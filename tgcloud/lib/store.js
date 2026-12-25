// All SQL is here. db needs run, all and get, each taking (sql, params), as in
// Telegram Serverless. Another host only has to offer the same three.

const LIVE = "('open','taken','high')";

export function makeStore(db, now) {
  const insert = async (sql, params) => (await db.run(sql, params)).rows[0];
  const s = {
    // settings
    async getSetting(key) {
      return (await db.get('SELECT value FROM settings WHERE key = :k', { ':k': key }))?.value ?? null;
    },
    async setSetting(key, value) {
      if (value === null) return db.run('DELETE FROM settings WHERE key = :k', { ':k': key });
      return db.run('INSERT INTO settings (key, value) VALUES (:k, :v) ON CONFLICT(key) DO UPDATE SET value = excluded.value', { ':k': key, ':v': String(value) });
    },
    async settingsLike(start) {
      return db.all('SELECT key, value FROM settings WHERE substr(key, 1, :n) = :s ORDER BY key', { ':n': start.length, ':s': start });
    },
    async home() {
      const rows = await db.all("SELECT key, value FROM settings WHERE key IN ('chat','reports','help','tips','paused')", {});
      const o = Object.fromEntries(rows.map((r) => [r.key, Number(r.value)]));
      // Paused: the topics are kept, but nothing is read from or posted in the group.
      if (o.paused && o.chat) return { chat: null, reports: null, help: null, tips: null, paused: o.chat };
      return { chat: o.chat || null, reports: o.reports ?? null, help: o.help ?? null, tips: o.tips ?? null };
    },

    // members
    async lang(userId) {
      return (await db.get('SELECT lang FROM members WHERE id = :id', { ':id': userId }))?.lang ?? null;
    },
    async setLang(userId, lang) {
      return db.run('INSERT INTO members (id, lang) VALUES (:id, :l) ON CONFLICT(id) DO UPDATE SET lang = excluded.lang', { ':id': userId, ':l': lang });
    },
    async forget(userId) {
      const p = { ':id': userId };
      // The database is clean at once. The cards in the group follow in batches.
      await db.run('UPDATE requests SET stale = CASE WHEN asker_id = :id AND has_photo = 1 THEN 2 ELSE max(coalesce(stale, 0), 1) END WHERE asker_id = :id OR helper_id = :id', p);
      for (const x of await db.all('SELECT * FROM posts', {})) {
        const people = JSON.parse(x.people);
        if (people.some((q) => q?.[0] === userId)) await s.setPeople(x.id, people.map((q) => (q?.[0] === userId ? null : q)));
      }
      await db.run('DELETE FROM members WHERE id = :id', p);
      await s.setSetting(`me:${userId}`, null);
      await db.run('DELETE FROM drafts WHERE user_id = :id', p);
      await db.run("UPDATE requests SET status = 'open', taken_at = NULL WHERE helper_id = :id AND status = 'taken'", p);
      await db.run('UPDATE requests SET asker_id = NULL, asker_name = NULL, note = NULL, photo = NULL WHERE asker_id = :id', p);
      await db.run('UPDATE requests SET helper_id = NULL, helper_name = NULL WHERE helper_id = :id', p);
      await db.run('UPDATE cards SET voice = NULL, voice_by = NULL WHERE voice_by = :id', p);
    },

    // posts that name a member
    async addPost(x) {
      return db.run('INSERT INTO posts (chat_id, message_id, kind, request, html, people, created_at) VALUES (:c, :m, :k, :r, :h, :p, :t)', { ':c': x.chatId, ':m': x.messageId, ':k': x.kind, ':r': x.request ?? null, ':h': x.html, ':p': JSON.stringify(x.people), ':t': now() });
    },
    async setPeople(id, people) {
      return db.run('UPDATE posts SET people = :p, stale = 1 WHERE id = :id', { ':p': JSON.stringify(people), ':id': id });
    },
    async stalePosts(limit) {
      return db.all('SELECT * FROM posts WHERE stale = 1 ORDER BY id LIMIT :n', { ':n': limit });
    },
    async postsOf(kind, request = null) {
      return request === null
        ? db.all('SELECT * FROM posts WHERE kind = :k ORDER BY id', { ':k': kind })
        : db.all('SELECT * FROM posts WHERE kind = :k AND request = :r ORDER BY id', { ':k': kind, ':r': request });
    },
    async postDone(id, keep) {
      return keep ? db.run('UPDATE posts SET stale = 0 WHERE id = :id', { ':id': id }) : db.run('DELETE FROM posts WHERE id = :id', { ':id': id });
    },
    async oldPosts(before, limit) {
      return db.all('SELECT * FROM posts WHERE created_at < :b AND stale = 0 ORDER BY id LIMIT :n', { ':b': before, ':n': limit });
    },

    // drafts
    async addDraft(d) {
      const r = await insert(
        'INSERT INTO drafts (user_id, lat, lon, zoom, objects, note, photo, created_at) VALUES (:u, :lat, :lon, :z, :o, :n, :p, :t) RETURNING *',
        { ':u': d.userId, ':lat': d.lat ?? null, ':lon': d.lon ?? null, ':z': d.zoom ?? null, ':o': JSON.stringify(d.objects || {}), ':n': d.note || null, ':p': d.photo || null, ':t': now() },
      );
      return r;
    },
    async draft(id, userId) {
      return (await db.get('SELECT * FROM drafts WHERE id = :id AND user_id = :u', { ':id': id, ':u': userId }));
    },
    async takeWaitingDraft(userId, since) {
      const r = await db.get('SELECT * FROM drafts WHERE user_id = :u AND lat IS NULL AND created_at >= :s ORDER BY id DESC LIMIT 1', { ':u': userId, ':s': since });
      if (r) await db.run('DELETE FROM drafts WHERE user_id = :u AND lat IS NULL', { ':u': userId });
      return r;
    },
    /** The place this person sent last and hasn't finished reporting. */
    async openDraft(userId, since) {
      return db.get('SELECT * FROM drafts WHERE user_id = :u AND lat IS NOT NULL AND created_at >= :s ORDER BY id DESC LIMIT 1', { ':u': userId, ':s': since });
    },
    async setDraft(id, { note, photo, apart }) {
      return db.run('UPDATE drafts SET note = :n, photo = :p, apart = :a WHERE id = :id', { ':n': note || null, ':p': photo || null, ':a': apart ? 1 : 0, ':id': id });
    },
    /** Deletes the draft and tells whether it was still there, so one tap makes one request. */
    async claimDraft(id, userId) {
      return (await db.run('DELETE FROM drafts WHERE id = :id AND user_id = :u', { ':id': id, ':u': userId })).rowsAffected > 0;
    },

    // requests
    async countToday(userId, since) {
      const a = await db.get('SELECT count(*) AS n FROM requests WHERE asker_id = :u AND created_at >= :s', { ':u': userId, ':s': since });
      return a.n;
    },
    async addRequest(r) {
      return (await insert(
        `INSERT INTO requests (lat, lon, zoom, objects, type, province, note, photo, status, asker_id, asker_name, created_at)
         VALUES (:lat, :lon, :z, :o, :ty, :pr, :n, :p, 'open', :u, :un, :t) RETURNING *`,
        { ':lat': r.lat, ':lon': r.lon, ':z': r.zoom ?? 17, ':o': typeof r.objects === 'string' ? r.objects : JSON.stringify(r.objects || {}), ':ty': r.type, ':pr': r.province ?? null, ':n': r.note || null, ':p': r.photo || null, ':u': r.askerId, ':un': r.askerName, ':t': now() },
      ));
    },
    async setPosted(id, chatId, threadId, messageId, hasPhoto) {
      return db.run('UPDATE requests SET chat_id = :c, thread_id = :th, message_id = :m, has_photo = :h WHERE id = :id', { ':h': hasPhoto ? 1 : 0, ':c': chatId, ':th': threadId || null, ':m': messageId, ':id': id });
    },
    async dropRequest(id) {
      return db.run("DELETE FROM requests WHERE id = :id AND message_id IS NULL", { ':id': id });
    },
    async request(id) {
      return (await db.get("SELECT * FROM requests WHERE id = :id AND status != 'deleted'", { ':id': id }));
    },
    async live() {
      return (await db.all(`SELECT * FROM requests WHERE status IN ${LIVE} ORDER BY created_at, id`, {}));
    },
    async mine(userId, limit) {
      return db.all("SELECT * FROM requests WHERE asker_id = :u AND status != 'deleted' AND message_id IS NOT NULL ORDER BY id DESC LIMIT :n", { ':u': userId, ':n': limit });
    },
    async mergedInto(id) {
      return db.all("SELECT * FROM requests WHERE status = 'merged' AND merged_into = :id ORDER BY id", { ':id': id });
    },
    /** Cards in the group that don't show the latest state yet. */
    async staleCards(limit) {
      return db.all('SELECT * FROM requests WHERE stale > 0 ORDER BY id LIMIT :n', { ':n': limit });
    },
    async markStale(id, how) {
      return db.run('UPDATE requests SET stale = :h WHERE id = :id', { ':h': how, ':id': id });
    },
    // Each change names the status it starts from, so two people tapping at the
    // same moment can't both take one request.
    async take(id, userId, name) {
      const r = await db.run(
        "UPDATE requests SET status = 'taken', helper_id = :u, helper_name = :n, taken_at = :t, first_taken_at = coalesce(first_taken_at, :t) WHERE id = :id AND status IN ('open','high')",
        { ':u': userId, ':n': name, ':t': now(), ':id': id },
      );
      return r.rowsAffected > 0;
    },
    async finish(id, userId, name) {
      const r = await db.run(
        `UPDATE requests SET status = 'done', closed_at = :t, helper_id = coalesce(helper_id, :u), helper_name = coalesce(helper_name, :n) WHERE id = :id AND status IN ${LIVE}`,
        { ':t': now(), ':u': userId, ':n': name, ':id': id },
      );
      return r.rowsAffected > 0;
    },
    async setHigh(id) {
      const r = await db.run("UPDATE requests SET status = 'high', helper_id = NULL, helper_name = NULL, taken_at = NULL WHERE id = :id AND status IN ('open','taken')", { ':id': id });
      return r.rowsAffected > 0;
    },
    async release(id) {
      const r = await db.run("UPDATE requests SET status = 'open', helper_id = NULL, helper_name = NULL, taken_at = NULL WHERE id = :id AND status = 'taken'", { ':id': id });
      return r.rowsAffected > 0;
    },
    async reopen(id) {
      const r = await db.run("UPDATE requests SET status = 'open', helper_id = NULL, helper_name = NULL, taken_at = NULL, closed_at = NULL, merged_into = NULL WHERE id = :id AND status IN ('done','closed','merged')", { ':id': id });
      return r.rowsAffected > 0;
    },
    async close(id) {
      const r = await db.run(`UPDATE requests SET status = 'closed', closed_at = :t WHERE id = :id AND status IN ${LIVE}`, { ':t': now(), ':id': id });
      return r.rowsAffected > 0;
    },
    async merge(id, into) {
      const r = await db.run(`UPDATE requests SET status = 'merged', merged_into = :b, closed_at = :t WHERE id = :id AND status IN ${LIVE}`, { ':b': into, ':t': now(), ':id': id });
      if (!r.rowsAffected) return false;
      // Requests merged into this one earlier now point at the same place.
      await db.run("UPDATE requests SET merged_into = :b, stale = max(coalesce(stale, 0), 1) WHERE status = 'merged' AND merged_into = :id", { ':b': into, ':id': id });
      return true;
    },
    // The number stays used, so request 12 never means two different places.
    async erase(id) {
      const r = await db.run(
        "UPDATE requests SET status = 'deleted', lat = 0, lon = 0, objects = NULL, note = NULL, photo = NULL, asker_id = NULL, asker_name = NULL, helper_id = NULL, helper_name = NULL, stale = 0, closed_at = :t WHERE id = :id AND status != 'deleted'",
        { ':t': now(), ':id': id },
      );
      return r.rowsAffected > 0;
    },
    async eraseEverything() {
      for (const t of ['requests', 'drafts', 'questions', 'counters', 'posts']) await db.run(`DELETE FROM ${t}`, {});
    },
    async stale(before, limit) {
      return (await db.all("SELECT * FROM requests WHERE status = 'taken' AND taken_at < :b ORDER BY taken_at LIMIT :n", { ':b': before, ':n': limit }));
    },
    async closedSince(since) {
      return (await db.all("SELECT * FROM requests WHERE status = 'done' AND closed_at >= :s ORDER BY closed_at", { ':s': since }));
    },
    async oldPeople(before, limit) {
      return (await db.all('SELECT * FROM requests WHERE closed_at < :b AND (asker_id IS NOT NULL OR helper_id IS NOT NULL OR photo IS NOT NULL OR note IS NOT NULL OR helper_name IS NOT NULL OR asker_name IS NOT NULL) ORDER BY closed_at LIMIT :n', { ':b': before, ':n': limit }));
    },
    async stripPeople(id) {
      return db.run('UPDATE requests SET asker_id = NULL, asker_name = NULL, helper_id = NULL, helper_name = NULL, photo = NULL, note = NULL, stale = CASE WHEN has_photo = 1 THEN 2 ELSE 1 END WHERE id = :id', { ':id': id });
    },
    async moveChat(from, to) {
      await db.run('UPDATE requests SET chat_id = :b WHERE chat_id = :a', { ':a': from, ':b': to });
      await db.run('UPDATE posts SET chat_id = :b WHERE chat_id = :a', { ':a': from, ':b': to });
      await s.setSetting('chat', to);
    },

    // cards
    async cardRows() {
      return db.all('SELECT * FROM cards ORDER BY updated_at', {});
    },
    async saveCard(key, patch) {
      const cols = { titleKm: 'title_km', titleEn: 'title_en', km: 'km', en: 'en', phrases: 'phrases', hidden: 'hidden', approved: 'approved', voice: 'voice', voiceBy: 'voice_by' };
      const names = Object.keys(patch).map((k) => cols[k]);
      const params = { ':key': key, ':t': now() };
      Object.keys(patch).forEach((k, i) => { params[`:v${i}`] = patch[k]; });
      const vals = names.map((_, i) => `:v${i}`);
      await db.run(
        `INSERT INTO cards (key, ${names.join(', ')}, updated_at) VALUES (:key, ${vals.join(', ')}, :t)
         ON CONFLICT(key) DO UPDATE SET ${names.map((n) => `${n} = excluded.${n}`).join(', ')}, updated_at = excluded.updated_at`,
        params,
      );
    },
    async resetCard(key) {
      return db.run('DELETE FROM cards WHERE key = :k', { ':k': key });
    },

    // questions
    async addQuestion(text, state) {
      return (await insert('INSERT INTO questions (text, state, created_at) VALUES (:x, :s, :t) RETURNING id', { ':x': text, ':s': state, ':t': now() })).id;
    },
    async question(id) {
      return db.get('SELECT * FROM questions WHERE id = :id', { ':id': id });
    },
    async setQuestion(id, from, to) {
      return (await db.run('UPDATE questions SET state = :b WHERE id = :id AND state = :a', { ':a': from, ':b': to, ':id': id })).rowsAffected > 0;
    },
    async missed(limit) {
      return db.all("SELECT * FROM questions WHERE state != 'hit' ORDER BY id DESC LIMIT :n", { ':n': limit });
    },

    // counters
    async count(name, day, n = 1) {
      return db.run('INSERT INTO counters (key, n) VALUES (:k, :n) ON CONFLICT(key) DO UPDATE SET n = n + excluded.n', { ':k': `${name}:${day}`, ':n': n });
    },
    async sum(name, fromDay) {
      return (await db.get('SELECT coalesce(sum(n), 0) AS n FROM counters WHERE key >= :a AND key < :b', { ':a': `${name}:${fromDay}`, ':b': `${name}:~` })).n;
    },
    async allSince(since) {
      return db.all("SELECT status, created_at, first_taken_at FROM requests WHERE created_at >= :s AND status NOT IN ('deleted','merged')", { ':s': since });
    },

    // cleaning and backup
    async purge({ drafts, hits, questions }) {
      await db.run('DELETE FROM drafts WHERE created_at < :t', { ':t': drafts });
      await db.run("DELETE FROM questions WHERE state = 'hit' AND created_at < :t", { ':t': hits });
      await db.run('DELETE FROM questions WHERE created_at < :t', { ':t': questions });
    },
    async backup() {
      return {
        requests: (await db.all("SELECT id, lat, lon, zoom, objects, type, province, note, status, merged_into, created_at, first_taken_at, closed_at FROM requests WHERE status != 'deleted' ORDER BY id", {})),
        cards: await db.all('SELECT key, title_km, title_en, km, en, phrases, hidden, approved, voice FROM cards ORDER BY key', {}),
        questions: await db.all("SELECT text, state, created_at FROM questions WHERE state != 'hit' ORDER BY id", {}),
        counters: await db.all('SELECT key, n FROM counters ORDER BY key', {}),
      };
    },
  };
  return s;
}
