const express = require('express');
const path = require('path');
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// ============================================================
// JUNG (정) - 일본 생활용품 직수입 쇼핑몰 API Server
// Usage:
//   node server.js          -> Start API server (port 3000)
//   node server.js --setup  -> Drop + Create tables + Seed, then exit
// ============================================================

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'jung-01-secret-key';
const TOSS_SECRET_KEY = process.env.TOSS_SECRET_KEY || 'test_gsk_docs_OaPz8L5KdmQXkzRz3y47BMw6';

// ----------------------------------------------------------
// Database connection
// ----------------------------------------------------------
const DATABASE_URL = (process.env.DATABASE_URL || 'postgresql://postgres.mcazpjswutxhhklpsqoy:qaz135xsw246@aws-1-ap-northeast-1.pooler.supabase.com:6543/postgres').trim();

const pool = new Pool({
  connectionString: DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

// ----------------------------------------------------------
// Middleware
// ----------------------------------------------------------
app.use(express.json());
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(200);
  next();
});
app.use(express.static(path.join(__dirname)));

// ===========================================================
// SQL Definitions
// ===========================================================

const DROP_TABLES = `
  DROP TABLE IF EXISTS jung_01_order_items CASCADE;
  DROP TABLE IF EXISTS jung_01_orders      CASCADE;
  DROP TABLE IF EXISTS jung_01_cart         CASCADE;
  DROP TABLE IF EXISTS jung_01_products     CASCADE;
  DROP TABLE IF EXISTS jung_01_users        CASCADE;
`;

const CREATE_USERS = `
  CREATE TABLE IF NOT EXISTS jung_01_users (
    id            SERIAL PRIMARY KEY,
    email         VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    name          VARCHAR(100) NOT NULL,
    phone         VARCHAR(20),
    address       TEXT,
    role          VARCHAR(20) DEFAULT 'customer',
    created_at    TIMESTAMP DEFAULT NOW()
  );
`;

const CREATE_PRODUCTS = `
  CREATE TABLE IF NOT EXISTS jung_01_products (
    id             SERIAL PRIMARY KEY,
    name           VARCHAR(255) NOT NULL,
    name_jp        VARCHAR(255),
    category       VARCHAR(50) NOT NULL,
    price          INTEGER NOT NULL,
    description    TEXT,
    description_jp TEXT,
    image_url      TEXT,
    stock          INTEGER DEFAULT 100,
    origin         VARCHAR(50) DEFAULT '일본',
    created_at     TIMESTAMP DEFAULT NOW()
  );
`;

const CREATE_CART = `
  CREATE TABLE IF NOT EXISTS jung_01_cart (
    id         SERIAL PRIMARY KEY,
    user_id    INTEGER REFERENCES jung_01_users(id) ON DELETE CASCADE,
    product_id INTEGER REFERENCES jung_01_products(id) ON DELETE CASCADE,
    quantity   INTEGER DEFAULT 1,
    created_at TIMESTAMP DEFAULT NOW()
  );
`;

const CREATE_ORDERS = `
  CREATE TABLE IF NOT EXISTS jung_01_orders (
    id               SERIAL PRIMARY KEY,
    user_id          INTEGER REFERENCES jung_01_users(id) ON DELETE SET NULL,
    guest_email      VARCHAR(255),
    guest_name       VARCHAR(100),
    guest_phone      VARCHAR(20),
    order_number     VARCHAR(50) UNIQUE NOT NULL,
    total_amount     INTEGER NOT NULL,
    shipping_fee     INTEGER DEFAULT 0,
    status           VARCHAR(50) DEFAULT 'pending',
    shipping_address TEXT,
    payment_key      VARCHAR(255),
    created_at       TIMESTAMP DEFAULT NOW()
  );
`;

const CREATE_ORDER_ITEMS = `
  CREATE TABLE IF NOT EXISTS jung_01_order_items (
    id         SERIAL PRIMARY KEY,
    order_id   INTEGER REFERENCES jung_01_orders(id) ON DELETE CASCADE,
    product_id INTEGER REFERENCES jung_01_products(id) ON DELETE SET NULL,
    quantity   INTEGER NOT NULL,
    price      INTEGER NOT NULL
  );
`;

const SEED_PRODUCTS = `
  INSERT INTO jung_01_products (name, name_jp, category, price, description, description_jp, image_url, stock, origin)
  VALUES
    -- 주방/キッチン (kitchen) x5
    ('이중 도시락 박스', '二段弁当箱', 'kitchen', 32000,
     '전통 일본식 이중 구조 도시락 통. 내부 칸막이로 반찬을 깔끔하게 담을 수 있습니다.',
     '伝統的な二段構造のお弁当箱。仕切り付きでおかずを綺麗に詰められます。',
     '/images/bento-box.svg', 50, '일본'),
    ('스테인리스 주방 가위', 'ステンレスキッチンはさみ', 'kitchen', 18000,
     '일본 세키시 스테인리스 주방 가위. 분리 세척이 가능하며, 다용도로 사용할 수 있습니다.',
     '関市のステンレスキッチンはさみ。分解洗浄可能で多用途に使えます。',
     '/images/kitchen-scissors.svg', 80, '일본'),
    ('히노키 나무 주걱', '檜しゃもじ', 'kitchen', 12000,
     '히노키(편백) 원목으로 만든 밥주걱. 은은한 나무 향이 나며, 밥이 잘 붙지 않습니다.',
     '檜の木で作られたしゃもじ。ほのかな木の香りで、ご飯がつきにくいです。',
     '/images/hinoki-paddle.svg', 100, '일본'),
    ('하사미야키 찻잔 세트', '波佐見焼 湯呑みセット', 'kitchen', 45000,
     '나가사키현 하사미야키 찻잔 2인 세트. 은은한 유약 빛깔이 매력적인 수제 도자기입니다.',
     '長崎県波佐見焼の湯呑み2個セット。上品な釉薬の色合いが魅力的な手作り陶器です。',
     '/images/hasami-cups.svg', 30, '일본'),
    ('남부철기 찻주전자', '南部鉄器 急須', 'kitchen', 89000,
     '이와테현 전통 남부철기 찻주전자. 철분 보충 효과가 있으며, 보온력이 뛰어납니다.',
     '岩手県の伝統的な南部鉄器の急須。鉄分補給効果があり、保温性に優れています。',
     '/images/nanbu-tetsubin.svg', 20, '일본'),

    -- 욕실·세탁/バス·ランドリー (bath) x5
    ('이마바리 목욕 타올', '今治バスタオル', 'bath', 28000,
     '일본 이마바리산 고급 목욕 타올. 뛰어난 흡수력과 부드러운 촉감이 특징입니다.',
     '日本今治産の高級バスタオル。優れた吸水力と柔らかな肌触りが特徴です。',
     '/images/imabari-towel.svg', 60, '일본'),
    ('규조토 비누받침', '珪藻土 石鹸置き', 'bath', 15000,
     '규조토 소재 비누받침. 뛰어난 흡수력으로 비누를 항상 건조하게 유지합니다.',
     '珪藻土の石鹸置き。優れた吸水力で石鹸を常に乾燥した状態に保ちます。',
     '/images/diatomite-soap.svg', 90, '일본'),
    ('메쉬 세탁망 3종 세트', 'メッシュ洗濯ネット3点セット', 'bath', 16000,
     '미세 메쉬 세탁망 3종 세트(대·중·소). 의류 보호에 최적화된 일본제 세탁망입니다.',
     '細かいメッシュの洗濯ネット3点セット。衣類保護に最適化された日本製です。',
     '/images/laundry-net.svg', 120, '일본'),
    ('스테인리스 빨래집게 20P', 'ステンレス洗濯ばさみ 20P', 'bath', 14000,
     '녹슬지 않는 스테인리스 빨래집게 20개 세트. 강한 클립력으로 바람에도 빨래가 날리지 않습니다.',
     'サビにくいステンレス洗濯ばさみ20個セット。強いクリップ力で風にも飛びません。',
     '/images/clothespins.svg', 100, '일본'),
    ('히노키 욕조 의자', '檜風呂椅子', 'bath', 55000,
     '히노키 원목 욕조 의자. 욕실에 은은한 편백 향을 더하며, 내습성이 뛰어납니다.',
     '檜の風呂椅子。浴室にほのかな檜の香りを添え、耐湿性に優れています。',
     '/images/hinoki-bath-stool.svg', 25, '일본'),

    -- 문구/文具 (stationery) x5
    ('파일럿 카쿠노 만년필', 'パイロット カクノ 万年筆', 'stationery', 22000,
     '파일럿 카쿠노 만년필. 초보자에게도 적합한 가벼운 필기감과 스마일 닙이 특징입니다.',
     'パイロット カクノ万年筆。初心者にも適した軽い書き心地とスマイルニブが特徴です。',
     '/images/kakuno-pen.svg', 70, '일본'),
    ('츠바메 노트 A5', 'ツバメノート A5', 'stationery', 8000,
     '1947년 창업의 전통 츠바메 노트. 부드러운 필기감의 고급 용지를 사용합니다.',
     '1947年創業の伝統ツバメノート。滑らかな書き心地の高品質な用紙を使用しています。',
     '/images/tsubame-notebook.svg', 150, '일본'),
    ('mt 마스킹테이프 5종 세트', 'mt マスキングテープ 5色セット', 'stationery', 15000,
     'mt 브랜드 마스킹테이프 5색 세트. 다이어리 꾸미기, 선물 포장 등 다양하게 활용할 수 있습니다.',
     'mtブランドのマスキングテープ5色セット。手帳デコ、ギフトラッピングなど多用途に活用できます。',
     '/images/mt-tape.svg', 100, '일본'),
    ('기타보시 연필 세트 12P', '北星鉛筆セット 12P', 'stationery', 12000,
     '기타보시 연필 12자루 세트. 부드러운 심과 깔끔한 디자인이 매력적인 일본 전통 연필입니다.',
     '北星鉛筆12本セット。滑らかな芯と綺麗なデザインが魅力的な日本の伝統鉛筆です。',
     '/images/kitaboshi-pencils.svg', 80, '일본'),
    ('미도리 MD 다이어리', 'ミドリ MDダイアリー', 'stationery', 25000,
     '미도리 MD 다이어리. 만년필에도 번지지 않는 고급 MD용지를 사용한 프리미엄 다이어리입니다.',
     'ミドリ MDダイアリー。万年筆でもにじまない高品質なMD用紙を使用したプレミアムダイアリーです。',
     '/images/midori-diary.svg', 40, '일본'),

    -- 인테리어/インテリア (interior) x5
    ('아로마 소이 캔들', 'アロマソイキャンドル', 'interior', 28000,
     '천연 소이왁스 아로마 캔들. 은은한 유자 향이 공간을 편안하게 채워줍니다.',
     '天然ソイワックスのアロマキャンドル。ほのかな柚子の香りが空間を穏やかに満たします。',
     '/images/soy-candle.svg', 45, '일본'),
    ('린넨 쿠션커버', 'リネンクッションカバー', 'interior', 24000,
     '내추럴 린넨 소재의 쿠션커버 (45x45cm). 자연스러운 질감이 인테리어에 따뜻함을 더합니다.',
     'ナチュラルリネン素材のクッションカバー(45x45cm)。自然な質感がインテリアに温かみを添えます。',
     '/images/linen-cushion.svg', 60, '일본'),
    ('시가라키야키 화병', '信楽焼 花瓶', 'interior', 38000,
     '시가현 시가라키야키 도자기 화병. 소박하면서도 깊은 멋이 있는 전통 도예 작품입니다.',
     '滋賀県信楽焼の花瓶。素朴でありながら深い味わいのある伝統陶芸作品です。',
     '/images/shigaraki-vase.svg', 25, '일본'),
    ('레무노스 벽시계', 'レムノス 掛け時計', 'interior', 65000,
     '레무노스 미니멀 벽시계. 심플한 디자인으로 어떤 공간에도 자연스럽게 어울립니다.',
     'レムノスのミニマル掛け時計。シンプルなデザインでどんな空間にも自然に馴染みます。',
     '/images/lemnos-clock.svg', 15, '일본'),
    ('교토 향 인센스 스틱', 'お香 インセンススティック', 'interior', 18000,
     '교토산 전통 향 인센스 스틱. 백단 향이 마음을 진정시키고 공간을 정화합니다.',
     '京都産の伝統的なお香インセンススティック。白檀の香りが心を落ち着かせ、空間を浄化します。',
     '/images/kyoto-incense.svg', 90, '일본');
`;

// ----------------------------------------------------------
// DB Initialization
// ----------------------------------------------------------
let dbInitialized = false;

async function ensureTables() {
  if (dbInitialized) return;
  const client = await pool.connect();
  try {
    await client.query(CREATE_USERS);
    await client.query(CREATE_PRODUCTS);
    await client.query(CREATE_CART);
    await client.query(CREATE_ORDERS);
    await client.query(CREATE_ORDER_ITEMS);
    dbInitialized = true;
  } finally {
    client.release();
  }
}

async function fullSetup() {
  const client = await pool.connect();
  try {
    console.log('[1/4] Dropping existing tables...');
    await client.query(DROP_TABLES);
    console.log('  -> Tables dropped.');

    console.log('[2/4] Creating tables...');
    await client.query(CREATE_USERS);
    await client.query(CREATE_PRODUCTS);
    await client.query(CREATE_CART);
    await client.query(CREATE_ORDERS);
    await client.query(CREATE_ORDER_ITEMS);
    console.log('  -> All tables created.');

    console.log('[3/4] Seeding admin account...');
    const adminHash = await bcrypt.hash('admin1234', 10);
    await client.query(
      "INSERT INTO jung_01_users (email, password_hash, name, role) VALUES ('admin@jung.kr', $1, '관리자', 'admin')",
      [adminHash]
    );
    console.log('  -> Admin: admin@jung.kr / admin1234');

    console.log('[4/4] Seeding product data (20 items)...');
    await client.query(SEED_PRODUCTS);
    console.log('  -> Products seeded.');

    const { rows } = await client.query('SELECT category, COUNT(*) as count FROM jung_01_products GROUP BY category ORDER BY category');
    console.log('\n=== Verification ===');
    rows.forEach(r => console.log(`  ${r.category}: ${r.count} items`));
    const total = rows.reduce((sum, r) => sum + parseInt(r.count), 0);
    console.log(`  TOTAL: ${total} items`);
    console.log('\nSetup completed successfully!');
  } catch (err) {
    console.error('Setup failed:', err.message);
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

// ----------------------------------------------------------
// DB init middleware
// ----------------------------------------------------------
app.use('/api', async (_req, res, next) => {
  try {
    await ensureTables();
    next();
  } catch (err) {
    console.error('DB init error:', err.message);
    res.status(500).json({ success: false, error: 'Database initialization failed' });
  }
});

// ----------------------------------------------------------
// Auth Middleware
// ----------------------------------------------------------
function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, error: 'Authentication required' });
  }
  try {
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = { id: decoded.id, email: decoded.email, role: decoded.role };
    next();
  } catch (err) {
    return res.status(401).json({ success: false, error: 'Invalid or expired token' });
  }
}

function optionalAuth(req, _res, next) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    try {
      const token = authHeader.split(' ')[1];
      const decoded = jwt.verify(token, JWT_SECRET);
      req.user = { id: decoded.id, email: decoded.email, role: decoded.role };
    } catch (err) { /* ignore */ }
  }
  next();
}

function adminMiddleware(req, res, next) {
  authMiddleware(req, res, () => {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ success: false, error: 'Admin access required' });
    }
    next();
  });
}

// ===========================================================
// API Routes
// ===========================================================

// -----------------------------------------------------------
// Auth
// -----------------------------------------------------------

app.post('/api/auth/register', async (req, res) => {
  try {
    const { email, password, name, phone } = req.body;
    if (!email || !password || !name) {
      return res.status(400).json({ success: false, error: 'email, password, name are required' });
    }

    const existing = await pool.query('SELECT id FROM jung_01_users WHERE email = $1', [email]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ success: false, error: '이미 가입된 이메일입니다' });
    }

    const password_hash = await bcrypt.hash(password, 10);
    const { rows } = await pool.query(
      'INSERT INTO jung_01_users (email, password_hash, name, phone) VALUES ($1, $2, $3, $4) RETURNING id, email, name, phone, role, created_at',
      [email, password_hash, name, phone || null]
    );
    const user = rows[0];
    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
    res.status(201).json({ success: true, data: { token, user } });
  } catch (err) {
    console.error('POST /api/auth/register error:', err.message);
    res.status(500).json({ success: false, error: 'Failed to register' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, error: 'email and password are required' });
    }

    const { rows } = await pool.query('SELECT * FROM jung_01_users WHERE email = $1', [email]);
    if (rows.length === 0) {
      return res.status(401).json({ success: false, error: '이메일 또는 비밀번호가 올바르지 않습니다' });
    }

    const user = rows[0];
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ success: false, error: '이메일 또는 비밀번호가 올바르지 않습니다' });
    }

    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
    const { password_hash: _, ...userWithoutPassword } = user;
    res.json({ success: true, data: { token, user: userWithoutPassword } });
  } catch (err) {
    console.error('POST /api/auth/login error:', err.message);
    res.status(500).json({ success: false, error: 'Failed to login' });
  }
});

app.get('/api/auth/me', authMiddleware, async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT id, email, name, phone, address, role, created_at FROM jung_01_users WHERE id = $1',
      [req.user.id]
    );
    if (rows.length === 0) return res.status(404).json({ success: false, error: 'User not found' });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to fetch user' });
  }
});

// -----------------------------------------------------------
// Products
// -----------------------------------------------------------

app.get('/api/products', async (req, res) => {
  try {
    const { category, search } = req.query;
    let query = 'SELECT * FROM jung_01_products';
    const conditions = [];
    const params = [];

    if (category) {
      params.push(category);
      conditions.push(`category = $${params.length}`);
    }
    if (search) {
      params.push(`%${search}%`);
      conditions.push(`(name ILIKE $${params.length} OR name_jp ILIKE $${params.length})`);
    }
    if (conditions.length > 0) query += ' WHERE ' + conditions.join(' AND ');
    query += ' ORDER BY id';

    const { rows } = await pool.query(query, params);
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error('GET /api/products error:', err.message);
    res.status(500).json({ success: false, error: 'Failed to fetch products' });
  }
});

app.get('/api/products/:id', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM jung_01_products WHERE id = $1', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ success: false, error: 'Product not found' });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to fetch product' });
  }
});

app.post('/api/products', adminMiddleware, async (req, res) => {
  try {
    const { name, name_jp, category, price, description, description_jp, image_url, stock } = req.body;
    if (!name || !category || !price) {
      return res.status(400).json({ success: false, error: 'name, category, price are required' });
    }
    const { rows } = await pool.query(
      `INSERT INTO jung_01_products (name, name_jp, category, price, description, description_jp, image_url, stock)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [name, name_jp || null, category, price, description || null, description_jp || null, image_url || null, stock || 100]
    );
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to create product' });
  }
});

app.put('/api/products/:id', adminMiddleware, async (req, res) => {
  try {
    const { name, name_jp, category, price, description, description_jp, image_url, stock } = req.body;
    const { rows } = await pool.query(
      `UPDATE jung_01_products SET name=$1, name_jp=$2, category=$3, price=$4, description=$5, description_jp=$6, image_url=$7, stock=$8
       WHERE id=$9 RETURNING *`,
      [name, name_jp, category, price, description, description_jp, image_url, stock, req.params.id]
    );
    if (rows.length === 0) return res.status(404).json({ success: false, error: 'Product not found' });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to update product' });
  }
});

app.delete('/api/products/:id', adminMiddleware, async (req, res) => {
  try {
    const { rows } = await pool.query('DELETE FROM jung_01_products WHERE id = $1 RETURNING *', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ success: false, error: 'Product not found' });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to delete product' });
  }
});

// -----------------------------------------------------------
// Cart
// -----------------------------------------------------------

app.get('/api/cart', authMiddleware, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT c.id, c.product_id, c.quantity, c.created_at,
              p.name, p.name_jp, p.price, p.image_url, p.category, p.stock
       FROM jung_01_cart c
       JOIN jung_01_products p ON c.product_id = p.id
       WHERE c.user_id = $1
       ORDER BY c.created_at DESC`,
      [req.user.id]
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to fetch cart' });
  }
});

app.post('/api/cart', authMiddleware, async (req, res) => {
  try {
    const { product_id, quantity } = req.body;
    if (!product_id) return res.status(400).json({ success: false, error: 'product_id is required' });

    // Check if already in cart
    const existing = await pool.query(
      'SELECT id, quantity FROM jung_01_cart WHERE user_id = $1 AND product_id = $2',
      [req.user.id, product_id]
    );
    if (existing.rows.length > 0) {
      const newQty = existing.rows[0].quantity + (quantity || 1);
      const { rows } = await pool.query(
        'UPDATE jung_01_cart SET quantity = $1 WHERE id = $2 RETURNING *',
        [newQty, existing.rows[0].id]
      );
      return res.json({ success: true, data: rows[0] });
    }

    const { rows } = await pool.query(
      'INSERT INTO jung_01_cart (user_id, product_id, quantity) VALUES ($1, $2, $3) RETURNING *',
      [req.user.id, product_id, quantity || 1]
    );
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to add to cart' });
  }
});

app.put('/api/cart/:id', authMiddleware, async (req, res) => {
  try {
    const { quantity } = req.body;
    if (!quantity || quantity < 1) {
      return res.status(400).json({ success: false, error: 'Valid quantity required (>= 1)' });
    }
    const { rows } = await pool.query(
      'UPDATE jung_01_cart SET quantity = $1 WHERE id = $2 AND user_id = $3 RETURNING *',
      [quantity, req.params.id, req.user.id]
    );
    if (rows.length === 0) return res.status(404).json({ success: false, error: 'Cart item not found' });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to update cart' });
  }
});

app.delete('/api/cart/:id', authMiddleware, async (req, res) => {
  try {
    const { rows } = await pool.query(
      'DELETE FROM jung_01_cart WHERE id = $1 AND user_id = $2 RETURNING *',
      [req.params.id, req.user.id]
    );
    if (rows.length === 0) return res.status(404).json({ success: false, error: 'Cart item not found' });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to delete cart item' });
  }
});

// -----------------------------------------------------------
// Orders
// -----------------------------------------------------------

app.post('/api/orders', optionalAuth, async (req, res) => {
  const client = await pool.connect();
  try {
    const { shipping_address, guest_email, guest_name, guest_phone, items, payment_key } = req.body;

    if (!items || items.length === 0) {
      return res.status(400).json({ success: false, error: 'items are required' });
    }
    if (!req.user && (!guest_name || !guest_phone)) {
      return res.status(400).json({ success: false, error: '비회원 주문 시 이름과 전화번호가 필요합니다' });
    }

    await client.query('BEGIN');

    // Calculate total
    let totalAmount = 0;
    const orderItems = [];
    for (const item of items) {
      const pResult = await client.query('SELECT id, price, name FROM jung_01_products WHERE id = $1', [item.product_id]);
      if (pResult.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(400).json({ success: false, error: `Product ${item.product_id} not found` });
      }
      const p = pResult.rows[0];
      totalAmount += p.price * item.quantity;
      orderItems.push({ product_id: p.id, quantity: item.quantity, price: p.price });
    }

    const shippingFee = totalAmount >= 50000 ? 0 : 3000;
    const orderNumber = 'JUNG-' + Date.now().toString(36).toUpperCase();

    const orderResult = await client.query(
      `INSERT INTO jung_01_orders (user_id, guest_email, guest_name, guest_phone, order_number, total_amount, shipping_fee, status, shipping_address, payment_key)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [
        req.user ? req.user.id : null,
        guest_email || null, guest_name || null, guest_phone || null,
        orderNumber, totalAmount, shippingFee, payment_key ? 'paid' : 'pending',
        shipping_address || null, payment_key || null
      ]
    );
    const order = orderResult.rows[0];

    for (const item of orderItems) {
      await client.query(
        'INSERT INTO jung_01_order_items (order_id, product_id, quantity, price) VALUES ($1,$2,$3,$4)',
        [order.id, item.product_id, item.quantity, item.price]
      );
    }

    // Clear DB cart if logged in
    if (req.user) {
      await client.query('DELETE FROM jung_01_cart WHERE user_id = $1', [req.user.id]);
    }

    await client.query('COMMIT');
    res.status(201).json({ success: true, data: { ...order, items: orderItems } });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('POST /api/orders error:', err.message);
    res.status(500).json({ success: false, error: 'Failed to create order' });
  } finally {
    client.release();
  }
});

app.get('/api/orders', authMiddleware, async (req, res) => {
  try {
    const ordersResult = await pool.query(
      'SELECT * FROM jung_01_orders WHERE user_id = $1 ORDER BY created_at DESC',
      [req.user.id]
    );
    const orders = [];
    for (const order of ordersResult.rows) {
      const itemsResult = await pool.query(
        `SELECT oi.*, p.name, p.name_jp, p.image_url, p.category
         FROM jung_01_order_items oi
         JOIN jung_01_products p ON oi.product_id = p.id
         WHERE oi.order_id = $1 ORDER BY oi.id`,
        [order.id]
      );
      orders.push({ ...order, items: itemsResult.rows });
    }
    res.json({ success: true, data: orders });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to fetch orders' });
  }
});

app.get('/api/orders/lookup', async (req, res) => {
  try {
    const { order_number, phone } = req.query;
    if (!order_number || !phone) {
      return res.status(400).json({ success: false, error: '주문번호와 전화번호가 필요합니다' });
    }
    const { rows } = await pool.query(
      'SELECT * FROM jung_01_orders WHERE order_number = $1 AND guest_phone = $2',
      [order_number, phone]
    );
    if (rows.length === 0) return res.status(404).json({ success: false, error: '주문을 찾을 수 없습니다' });

    const itemsResult = await pool.query(
      `SELECT oi.*, p.name, p.name_jp, p.image_url
       FROM jung_01_order_items oi
       JOIN jung_01_products p ON oi.product_id = p.id
       WHERE oi.order_id = $1`,
      [rows[0].id]
    );
    res.json({ success: true, data: { ...rows[0], items: itemsResult.rows } });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to lookup order' });
  }
});

// -----------------------------------------------------------
// Admin
// -----------------------------------------------------------

app.get('/api/admin/orders', adminMiddleware, async (req, res) => {
  try {
    const ordersResult = await pool.query('SELECT * FROM jung_01_orders ORDER BY created_at DESC');
    const orders = [];
    for (const order of ordersResult.rows) {
      const itemsResult = await pool.query(
        `SELECT oi.*, p.name, p.image_url
         FROM jung_01_order_items oi
         JOIN jung_01_products p ON oi.product_id = p.id
         WHERE oi.order_id = $1`,
        [order.id]
      );
      orders.push({ ...order, items: itemsResult.rows });
    }
    res.json({ success: true, data: orders });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to fetch orders' });
  }
});

app.put('/api/orders/:id/status', adminMiddleware, async (req, res) => {
  try {
    const { status } = req.body;
    const validStatuses = ['pending', 'paid', 'shipping', 'delivered', 'cancelled'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, error: 'Invalid status' });
    }
    const { rows } = await pool.query(
      'UPDATE jung_01_orders SET status = $1 WHERE id = $2 RETURNING *',
      [status, req.params.id]
    );
    if (rows.length === 0) return res.status(404).json({ success: false, error: 'Order not found' });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to update order status' });
  }
});

// -----------------------------------------------------------
// Admin - Stats / Users
// -----------------------------------------------------------

app.get('/api/admin/stats', adminMiddleware, async (req, res) => {
  try {
    const [todaySales, monthlySales, todayOrders, totalUsers] = await Promise.all([
      pool.query("SELECT COALESCE(SUM(total_amount),0) as v FROM jung_01_orders WHERE created_at >= CURRENT_DATE AND status != 'cancelled'"),
      pool.query("SELECT COALESCE(SUM(total_amount),0) as v FROM jung_01_orders WHERE created_at >= date_trunc('month', CURRENT_DATE) AND status != 'cancelled'"),
      pool.query("SELECT COUNT(*) as v FROM jung_01_orders WHERE created_at >= CURRENT_DATE"),
      pool.query("SELECT COUNT(*) as v FROM jung_01_users WHERE role='customer'"),
    ]);
    res.json({ success: true, data: {
      todaySales: Number(todaySales.rows[0].v),
      monthlySales: Number(monthlySales.rows[0].v),
      todayOrders: Number(todayOrders.rows[0].v),
      totalUsers: Number(totalUsers.rows[0].v),
    }});
  } catch (err) {
    console.error('GET /api/admin/stats error:', err.message);
    res.status(500).json({ success: false, error: 'Failed to fetch stats' });
  }
});

app.get('/api/admin/users', adminMiddleware, async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT id, email, name, phone, role, created_at FROM jung_01_users ORDER BY created_at DESC');
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to fetch users' });
  }
});

app.delete('/api/admin/users/:id', adminMiddleware, async (req, res) => {
  try {
    if (String(req.params.id) === String(req.user.id)) {
      return res.status(403).json({ success: false, error: '자기 자신은 삭제할 수 없습니다' });
    }
    const { rows } = await pool.query("DELETE FROM jung_01_users WHERE id = $1 AND role = 'customer' RETURNING *", [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ success: false, error: '삭제할 수 없는 사용자입니다' });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to delete user' });
  }
});

// -----------------------------------------------------------
// Payment (TossPayments confirmation)
// -----------------------------------------------------------

app.post('/api/payments/confirm', async (req, res) => {
  try {
    const { paymentKey, orderId, amount } = req.body;
    if (!paymentKey || !orderId || !amount) {
      return res.status(400).json({ success: false, error: 'paymentKey, orderId, amount are required' });
    }

    const response = await fetch('https://api.tosspayments.com/v1/payments/confirm', {
      method: 'POST',
      headers: {
        'Authorization': 'Basic ' + Buffer.from(TOSS_SECRET_KEY + ':').toString('base64'),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ paymentKey, orderId, amount }),
    });

    const data = await response.json();
    if (response.ok) {
      await pool.query(
        'UPDATE jung_01_orders SET payment_key = $1, status = $2 WHERE order_number = $3',
        [paymentKey, 'paid', orderId]
      );
      res.json({ success: true, data });
    } else {
      res.status(400).json({ success: false, error: data.message || 'Payment confirmation failed' });
    }
  } catch (err) {
    console.error('POST /api/payments/confirm error:', err.message);
    res.status(500).json({ success: false, error: 'Payment confirmation failed' });
  }
});

// ===========================================================
// SPA Fallback
// ===========================================================
app.get('/{*splat}', (_req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// ===========================================================
// Startup
// ===========================================================
if (require.main === module) {
  if (process.argv.includes('--setup')) {
    fullSetup().then(() => process.exit(0)).catch(() => process.exit(1));
  } else {
    ensureTables()
      .then(() => {
        app.listen(PORT, () => {
          console.log(`JUNG (정) Server running on http://localhost:${PORT}`);
          console.log('  API: /api/auth, /api/products, /api/cart, /api/orders');
          console.log('  Admin: admin@jung.kr / admin1234');
          console.log('  Setup: node server.js --setup');
        });
      })
      .catch(err => {
        console.error('Failed to start server:', err.message);
        process.exit(1);
      });
  }
}

module.exports = app;
