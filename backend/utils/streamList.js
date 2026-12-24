// Sends a long list as one JSON array, a few records at a time. The answer is the same
// as res.json(list), but the server never holds the whole list in memory.
async function streamList(res, query, shape = record => record) {
  const cursor = query.cursor({ batchSize: 200 });
  let gone = false;
  const close = () => { gone = true; };
  res.once('close', close);
  try {
    // Read the first record before answering, so a database problem is still reported normally.
    let record = await cursor.next();
    res.set('Content-Type', 'application/json; charset=utf-8');
    let part = '[';
    for (let first = true; record && !gone; first = false) {
      part += (first ? '' : ',') + JSON.stringify(shape(record));
      if (part.length > 65536) {
        // Wait for a slow phone instead of piling the answer up in memory.
        if (!res.write(part) && !gone) {
          await new Promise(done => {
            const finish = () => { res.off('drain', finish); res.off('close', finish); done(); };
            res.once('drain', finish);
            res.once('close', finish);
          });
        }
        part = '';
      }
      record = await cursor.next();
    }
    if (!gone) res.end(part + ']');
  } catch (error) {
    if (!res.headersSent) throw error;
    // Half a list must never look like a complete one.
    res.destroy();
  } finally {
    res.off('close', close);
    await cursor.close().catch(() => {});
  }
}

module.exports = { streamList };
