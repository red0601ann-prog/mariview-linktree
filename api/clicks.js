// 링크별 클릭 수 API (Vercel 서버리스 함수)
// GET  /api/clicks          -> { counts: { "링크주소": 클릭수, ... } }
// POST /api/clicks {href}   -> 해당 링크 클릭 수 +1
const { MongoClient } = require('mongodb');

let clientPromise;
function getClient() {
  if (!clientPromise) {
    clientPromise = new MongoClient(process.env.MONGODB_URI).connect();
  }
  return clientPromise;
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    const clicks = (await getClient()).db('linktree').collection('clicks');

    if (req.method === 'GET') {
      const docs = await clicks.find({}).toArray();
      const counts = {};
      docs.forEach((d) => { counts[d.href] = d.count; });
      return res.status(200).json({ counts });
    }

    if (req.method === 'POST') {
      let body = req.body || {};
      if (typeof body === 'string') {
        try { body = JSON.parse(body); } catch (e) { body = {}; }
      }
      const href = body.href;
      if (typeof href !== 'string' || !/^https?:\/\//.test(href) || href.length > 300) {
        return res.status(400).json({ error: 'href가 올바르지 않습니다' });
      }
      await clicks.updateOne(
        { href },
        { $inc: { count: 1 }, $set: { updatedAt: new Date() } },
        { upsert: true }
      );
      const doc = await clicks.findOne({ href });
      return res.status(200).json({ href, count: doc.count });
    }

    return res.status(405).json({ error: 'GET 또는 POST만 가능합니다' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: '데이터베이스 오류' });
  }
};
