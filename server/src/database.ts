import Database from 'better-sqlite3';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const db = new Database(join(__dirname, '../data/growth.db'));

// 初始化数据库表结构
function initDatabase() {
  db.exec(`
    -- 目标表
    CREATE TABLE IF NOT EXISTS goals (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      grade TEXT,
      semester TEXT,
      period TEXT,
      target_date TEXT,
      parent_id TEXT REFERENCES goals(id),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- 科目表
    CREATE TABLE IF NOT EXISTS subjects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT,
      parent_id TEXT REFERENCES subjects(id),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- 能力指标表
    CREATE TABLE IF NOT EXISTS ability_indicators (
      id TEXT PRIMARY KEY,
      subject_id TEXT NOT NULL REFERENCES subjects(id),
      name TEXT NOT NULL,
      initial REAL NOT NULL,
      current REAL NOT NULL,
      target REAL NOT NULL,
      level INTEGER DEFAULT 1,
      unit TEXT,
      description TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- 任务表
    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT,
      subject_id TEXT REFERENCES subjects(id),
      ability_indicator_id TEXT REFERENCES ability_indicators(id),
      reward INTEGER NOT NULL,
      type TEXT NOT NULL,
      frequency TEXT NOT NULL,
      status TEXT NOT NULL,
      completed_at TEXT,
      due_date TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- 用户配置表
    CREATE TABLE IF NOT EXISTS user_configs (
      id TEXT PRIMARY KEY,
      role TEXT NOT NULL,
      child_name TEXT,
      current_grade TEXT,
      academic_year TEXT,
      preferences TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- 进度记录表
    CREATE TABLE IF NOT EXISTS progress_records (
      id TEXT PRIMARY KEY,
      ability_indicator_id TEXT NOT NULL REFERENCES ability_indicators(id),
      value REAL NOT NULL,
      record_date TEXT NOT NULL,
      task_id TEXT REFERENCES tasks(id),
      created_at TEXT NOT NULL
    );

    -- 目标-能力指标关联表（二维矩阵）
    CREATE TABLE IF NOT EXISTS goal_indicators (
      id TEXT PRIMARY KEY,
      goal_id TEXT NOT NULL REFERENCES goals(id),
      indicator_id TEXT NOT NULL REFERENCES ability_indicators(id),
      stage_target REAL NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(goal_id, indicator_id)
    );

    -- 成就表
    CREATE TABLE IF NOT EXISTS achievements (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      icon TEXT,
      type TEXT NOT NULL,
      condition_field TEXT,
      condition_value INTEGER,
      reward INTEGER DEFAULT 0,
      created_at TEXT NOT NULL
    );

    -- 用户成就表（记录已解锁的成就）
    CREATE TABLE IF NOT EXISTS user_achievements (
      id TEXT PRIMARY KEY,
      achievement_id TEXT NOT NULL REFERENCES achievements(id),
      unlocked_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    -- 连续任务记录表
    CREATE TABLE IF NOT EXISTS streak_records (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL UNIQUE,
      task_count INTEGER DEFAULT 0,
      created_at TEXT NOT NULL
    );

    -- 创建索引
    CREATE INDEX IF NOT EXISTS idx_goals_parent ON goals(parent_id);
    CREATE INDEX IF NOT EXISTS idx_subjects_parent ON subjects(parent_id);
    CREATE INDEX IF NOT EXISTS idx_indicators_subject ON ability_indicators(subject_id);
    CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
    CREATE INDEX IF NOT EXISTS idx_progress_indicator ON progress_records(ability_indicator_id);
    CREATE INDEX IF NOT EXISTS idx_user_achievements ON user_achievements(achievement_id);
    CREATE INDEX IF NOT EXISTS idx_streak_date ON streak_records(date);
    CREATE INDEX IF NOT EXISTS idx_goal_indicators_goal ON goal_indicators(goal_id);
    CREATE INDEX IF NOT EXISTS idx_goal_indicators_indicator ON goal_indicators(indicator_id);
  `);

  // 插入默认配置
  const configCount = db.prepare('SELECT COUNT(*) as count FROM user_configs').get() as { count: number };
  const now = new Date().toISOString();
  if (configCount.count === 0) {
    db.prepare(`
      INSERT INTO user_configs (id, role, child_name, current_grade, academic_year, preferences, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'default',
      '家长',
      '孩子',
      '一年级',
      '2024-2025',
      JSON.stringify({ theme: 'light', notifications: true, showProgress: true }),
      new Date().toISOString(),
      new Date().toISOString()
    );
  }

  // 插入默认科目体系
  const subjectCount = db.prepare('SELECT COUNT(*) as count FROM subjects').get() as { count: number };
  if (subjectCount.count === 0) {
    // 语文
    db.prepare(`
      INSERT INTO subjects (id, name, category, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run('sub_chinese', '语文', '主科', null, now, now);

    // 语文子类
    const chineseSubs = ['基础', '阅读理解', '作文', '古诗及文言文', '课外阅读'];
    chineseSubs.forEach(sub => {
      db.prepare(`
        INSERT INTO subjects (id, name, category, parent_id, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(`sub_chinese_${sub}`, sub, '语文子类', 'sub_chinese', now, now);
    });

    // 数学
    db.prepare(`
      INSERT INTO subjects (id, name, category, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run('sub_math', '数学', '主科', null, now, now);

    // 数学子类
    const mathSubs = ['计算能力', '逻辑思维', '几何图形', '应用题', '奥数拓展'];
    mathSubs.forEach(sub => {
      db.prepare(`
        INSERT INTO subjects (id, name, category, parent_id, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(`sub_math_${sub}`, sub, '数学子类', 'sub_math', now, now);
    });

    // 英语
    db.prepare(`
      INSERT INTO subjects (id, name, category, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run('sub_english', '英语', '主科', null, now, now);

    const englishSubs = ['词汇量', '听力', '口语', '阅读', '写作'];
    englishSubs.forEach(sub => {
      db.prepare(`
        INSERT INTO subjects (id, name, category, parent_id, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(`sub_english_${sub}`, sub, '英语子类', 'sub_english', now, now);
    });

    // 地理
    db.prepare(`
      INSERT INTO subjects (id, name, category, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run('sub_geography', '地理', '文科', null, now, now);

    // 历史
    db.prepare(`
      INSERT INTO subjects (id, name, category, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run('sub_history', '历史', '文科', null, now, now);

    // 物理
    db.prepare(`
      INSERT INTO subjects (id, name, category, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run('sub_physics', '物理', '理科', null, now, now);

    // 化学
    db.prepare(`
      INSERT INTO subjects (id, name, category, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run('sub_chemistry', '化学', '理科', null, now, now);

    // 生物
    db.prepare(`
      INSERT INTO subjects (id, name, category, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run('sub_biology', '生物', '理科', null, now, now);

    // 道法
    db.prepare(`
      INSERT INTO subjects (id, name, category, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run('sub_politics', '道法', '文科', null, now, now);

    // 体育
    db.prepare(`
      INSERT INTO subjects (id, name, category, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run('sub_pe', '体育', '健康', null, now, now);

    // 音乐
    db.prepare(`
      INSERT INTO subjects (id, name, category, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run('sub_music', '音乐', '艺术', null, now, now);

    // 美术
    db.prepare(`
      INSERT INTO subjects (id, name, category, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run('sub_art', '美术', '艺术', null, now, now);

    // 信息技术
    db.prepare(`
      INSERT INTO subjects (id, name, category, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run('sub_tech', '信息技术', '技能', null, now, now);

    // 劳动
    db.prepare(`
      INSERT INTO subjects (id, name, category, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run('sub_labor', '劳动', '技能', null, now, now);

    // 科学（小学综合）
    db.prepare(`
      INSERT INTO subjects (id, name, category, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run('sub_science', '科学', '综合', null, now, now);

    // 综合素养
    db.prepare(`
      INSERT INTO subjects (id, name, category, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run('sub_comprehensive', '综合素养', '软技能', null, now, now);
  }

  // 插入默认能力指标（按2022新课标具体量化标准）
  const indicatorCount = db.prepare('SELECT COUNT(*) as count FROM ability_indicators').get() as { count: number };
  if (indicatorCount.count === 0) {
    // ========== 语文核心素养指标 (5个) - 指标与阶段独立关联 ==========
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_cn_chars', 'sub_chinese', '识字量', 300, 300, 3000, 1, '字', '【语言运用】认识常用汉字数量（累计），阶段目标通过goal_indicators独立设置', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_cn_read', 'sub_chinese', '课外阅读', 5, 5, 100, 1, '万字', '【阅读素养】课外阅读总量（累计），各阶段目标独立设置', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_cn_poetry', 'sub_chinese', '古诗文背诵', 0, 0, 160, 1, '篇', '【全学段】背诵优秀古诗文160篇（初中毕业要求）', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_cn_read_rate', 'sub_chinese', '阅读理解正确率', 50, 50, 90, 1, '%', '阅读理解题目正确率目标', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_cn_write', 'sub_chinese', '写作能力', 1, 1, 5, 1, '级', '【审美创造】能够具体明确、文从字顺表达', now, now);

    // ========== 数学核心素养指标 (6个) - 指标与阶段独立关联 ==========
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_math_calc', 'sub_math', '计算能力', 10, 10, 50, 1, '题/分', '【运算能力】基础计算速度与正确率，阶段目标独立设置', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_math_calc_acc', 'sub_math', '计算正确率', 85, 85, 98, 1, '%', '计算题正确率', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_math_problem', 'sub_math', '解决问题能力', 1, 1, 5, 1, '级', '【模型意识】能用数学方法解决实际问题', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_math_geometry', 'sub_math', '空间想象能力', 1, 1, 5, 1, '级', '【几何直观】认识平面图形、立体图形', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_math_data', 'sub_math', '数据统计能力', 1, 1, 5, 1, '级', '【数据意识】收集、整理、分析数据', now, now);

    // ========== 英语核心素养指标 (5个) - 指标与阶段独立关联 ==========
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_en_vocab', 'sub_english', '词汇量', 200, 200, 800, 1, '词', '【语言运用】掌握英语词汇数量（累计），各阶段目标独立设置', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_en_vocab_mid', 'sub_english', '词汇量(初中)', 800, 800, 1600, 1, '词', '【第四学段】累计认识1600词（新课标五级）', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_en_listen', 'sub_english', '听说能力', 50, 50, 85, 1, '%', '【语言能力】听力和口语表达正确率', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_en_read', 'sub_english', '阅读理解', 50, 50, 85, 1, '%', '【语言能力】阅读理解正确率', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_en_write', 'sub_english', '写作能力', 1, 1, 5, 1, '级', '【语言能力】能够书面表达、进行简单交流', now, now);

    // ========== 道德与法治核心素养指标 (4个) ==========
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_political_identity', 'sub_politics', '政治认同', 1, 1, 5, 1, '级', '【核心素养】认同中国特色社会主义', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_political_moral', 'sub_politics', '道德修养', 1, 1, 5, 1, '级', '【核心素养】个人品德、家庭美德、社会公德', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_political_legal', 'sub_politics', '法治观念', 1, 1, 5, 1, '级', '【核心素养】宪法法律至上、权利义务', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_political_resp', 'sub_politics', '责任意识', 1, 1, 5, 1, '级', '【核心素养】担当民族复兴大任', now, now);

    // ========== 历史核心素养指标 (5个) ==========
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_hist_materialism', 'sub_history', '唯物史观', 1, 1, 5, 1, '级', '【核心素养】生产力与生产关系', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_hist_time', 'sub_history', '时空观念', 1, 1, 5, 1, '级', '【核心素养】历史事件的时间空间联系', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_hist_evidence', 'sub_history', '史料实证', 1, 1, 5, 1, '级', '【核心素养】搜集、整理、运用史料', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_hist_interpret', 'sub_history', '历史解释', 1, 1, 5, 1, '级', '【核心素养】分析和评价历史事件', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_hist_patriotism', 'sub_history', '家国情怀', 1, 1, 5, 1, '级', '【核心素养】对国家的认同感', now, now);

    // ========== 地理核心素养指标 (4个) ==========
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_geo_region', 'sub_geography', '区域认知', 1, 1, 5, 1, '级', '【核心素养】认识区域、空间定位', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_geo_think', 'sub_geography', '综合思维', 1, 1, 5, 1, '级', '【核心素养】地理要素综合分析', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_geo_practice', 'sub_geography', '地理实践力', 1, 1, 5, 1, '级', '【核心素养】地图使用、野外考察', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_geo_human', 'sub_geography', '人地协调观', 1, 1, 5, 1, '级', '【核心素养】人口资源环境发展', now, now);

    // ========== 物理核心素养指标 (4个) ==========
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_phy_concept', 'sub_physics', '物理观念', 1, 1, 5, 1, '级', '【核心素养】物质观、运动观、能量观', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_phy_scientific', 'sub_physics', '科学思维', 1, 1, 5, 1, '级', '【核心素养】模型建构、科学推理', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_phy_experiment', 'sub_physics', '科学探究', 1, 1, 5, 1, '级', '【核心素养】实验设计、数据分析', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_phy_science', 'sub_physics', '科学态度', 1, 1, 5, 1, '级', '【核心素养】实事求是、社会责任感', now, now);

    // ========== 化学核心素养指标 (4个) ==========
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_chem_concept', 'sub_chemistry', '化学观念', 1, 1, 5, 1, '级', '【核心素养】元素观、微粒观、变化观', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_chem_think', 'sub_chemistry', '科学思维', 1, 1, 5, 1, '级', '【核心素养】模型认知、证据推理', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_chem_experiment', 'sub_chemistry', '科学探究', 1, 1, 5, 1, '级', '【核心素养】实验操作、分析能力', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_chem_society', 'sub_chemistry', '社会责任', 1, 1, 5, 1, '级', '【核心素养】化学与可持续发展', now, now);

    // ========== 生物核心素养指标 (4个) ==========
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_bio_life', 'sub_biology', '生命观念', 1, 1, 5, 1, '级', '【生命观念】结构与功能观、物质与能量观、稳态与平衡观', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_bio_scientific', 'sub_biology', '科学思维', 1, 1, 5, 1, '级', '【科学思维】归纳概括、模型建构、批判性思维', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_bio_inquiry', 'sub_biology', '探究实践', 1, 1, 5, 1, '级', '【探究实践】观察、实验、调查能力', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_bio_society', 'sub_biology', '社会责任', 1, 1, 5, 1, '级', '【社会责任】健康生活、保护环境、关爱生命', now, now);

    // ========== 科学核心素养指标 (小学，4个) ==========
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_sci_curiosity', 'sub_science', '科学好奇心', 1, 1, 5, 1, '级', '【科学好奇心】对自然现象的好奇和探究兴趣', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_sci_truth', 'sub_science', '崇尚真知', 1, 1, 5, 1, '级', '【崇尚真知】实事求是、理性思维', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_sci_think', 'sub_science', '理性思维', 1, 1, 5, 1, '级', '【理性思维】逻辑推理、证据分析能力', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_sci_responsibility', 'sub_science', '责任担当', 1, 1, 5, 1, '级', '【责任担当】社会责任感、环境保护意识', now, now);

    // ========== 体育与健康核心素养指标 (5个) - 指标与阶段独立关联 ==========
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_pe_fitness', 'sub_pe', '体质健康', 60, 60, 90, 1, '分', '【体质健康】国家学生体质健康标准得分，各阶段目标独立设置', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_pe_run', 'sub_pe', '50米跑', 13, 13, 9.0, 1, '秒', '【运动能力】50米跑成绩（越低越好），各阶段目标独立设置', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_pe_jump', 'sub_pe', '立定跳远', 1.3, 1.3, 1.8, 1, '米', '【运动能力】立定跳远成绩，各阶段目标独立设置', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_pe_jumprope', 'sub_pe', '跳绳', 30, 30, 120, 1, '个/分', '【运动能力】1分钟跳绳次数，各阶段目标独立设置', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_pe_vital', 'sub_pe', '肺活量', 1200, 1200, 2500, 1, 'ml', '【健康水平】肺活量指数', now, now);

    // ========== 艺术核心素养指标 (4个) ==========
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_art_aesthetic', 'sub_art', '审美感知', 1, 1, 5, 1, '级', '【审美感知】对美的感受、欣赏和评价能力', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_art_express', 'sub_art', '艺术表现', 1, 1, 5, 1, '级', '【艺术表现】演唱、演奏、绘画、表演能力', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_art_creative', 'sub_art', '创意实践', 1, 1, 5, 1, '级', '【创意实践】艺术创作、设计和创新能力', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_art_culture', 'sub_art', '文化理解', 1, 1, 5, 1, '级', '【文化理解】理解艺术与文化的关系', now, now);

    // ========== 音乐素养指标 (3个) ==========
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_music_basic', 'sub_music', '音乐基础素养', 1, 1, 5, 1, '级', '乐理知识、读谱能力、音乐常识', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_music_perform', 'sub_music', '演唱/演奏能力', 1, 1, 5, 1, '级', '演唱歌曲或演奏乐器的能力', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_music_appreciate', 'sub_music', '音乐审美能力', 1, 1, 5, 1, '级', '欣赏、分析、评价音乐作品', now, now);

    // ========== 信息技术/劳动/综合素养 (7个) ==========
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_tech_digital', 'sub_tech', '信息意识', 1, 1, 5, 1, '级', '【信息意识】信息的获取、评估、使用能力', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_tech_computing', 'sub_tech', '计算思维', 1, 1, 5, 1, '级', '【计算思维】问题分解、模式识别、算法设计', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_tech_digital_create', 'sub_tech', '数字化学习与创新', 1, 1, 5, 1, '级', '【数字化创新】数字化学系工具和创造性应用', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_labor_concept', 'sub_labor', '劳动观念', 1, 1, 5, 1, '级', '【劳动观念】劳动光荣、创造美好的价值观', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_labor_skill', 'sub_labor', '劳动能力', 1, 1, 5, 1, '级', '【劳动能力】日常生活劳动、生产劳动、服务性劳动', now, now);
    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('ind_labor_habit', 'sub_labor', '劳动习惯与品质', 1, 1, 5, 1, '级', '【劳动习惯】勤俭节约、吃苦耐劳、精益求精', now, now);
  }

  // 插入默认目标体系（按新课标学段划分）
  const goalCount = db.prepare('SELECT COUNT(*) as count FROM goals').get() as { count: number };
  if (goalCount.count === 0) {
    // ========== 顶层目标 ==========
    db.prepare(`
      INSERT INTO goals (id, name, type, grade, semester, period, target_date, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('goal_lifetime', '终身发展', '工作目标', null, null, null, null, null, now, now);

    // ========== 第一学段：小学1-2年级 ==========
    db.prepare(`
      INSERT INTO goals (id, name, type, grade, semester, period, target_date, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('goal_stage1', '第一学段目标', '学段', '1-2年级', null, '第一学段', null, 'goal_lifetime', now, now);
    db.prepare(`
      INSERT INTO goals (id, name, type, grade, semester, period, target_date, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('goal_stage1_g1', '一年级', '年级', '一年级', null, '第一学段', null, 'goal_stage1', now, now);
    db.prepare(`
      INSERT INTO goals (id, name, type, grade, semester, period, target_date, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('goal_stage1_g1s1', '一年级上学期', '学期', '一年级', '上学期', '第一学段', null, 'goal_stage1_g1', now, now);
    db.prepare(`
      INSERT INTO goals (id, name, type, grade, semester, period, target_date, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('goal_stage1_g1s2', '一年级下学期', '学期', '一年级', '下学期', '第一学段', null, 'goal_stage1_g1', now, now);
    db.prepare(`
      INSERT INTO goals (id, name, type, grade, semester, period, target_date, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('goal_stage1_g2', '二年级', '年级', '二年级', null, '第一学段', null, 'goal_stage1', now, now);
    db.prepare(`
      INSERT INTO goals (id, name, type, grade, semester, period, target_date, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('goal_stage1_g2s1', '二年级上学期', '学期', '二年级', '上学期', '第一学段', null, 'goal_stage1_g2', now, now);
    db.prepare(`
      INSERT INTO goals (id, name, type, grade, semester, period, target_date, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('goal_stage1_g2s2', '二年级下学期', '学期', '二年级', '下学期', '第一学段', null, 'goal_stage1_g2', now, now);

    // ========== 第二学段：小学3-4年级 ==========
    db.prepare(`
      INSERT INTO goals (id, name, type, grade, semester, period, target_date, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('goal_stage2', '第二学段目标', '学段', '3-4年级', null, '第二学段', null, 'goal_lifetime', now, now);
    db.prepare(`
      INSERT INTO goals (id, name, type, grade, semester, period, target_date, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('goal_stage2_g3', '三年级', '年级', '三年级', null, '第二学段', null, 'goal_stage2', now, now);
    db.prepare(`
      INSERT INTO goals (id, name, type, grade, semester, period, target_date, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('goal_stage2_g3s1', '三年级上学期', '学期', '三年级', '上学期', '第二学段', null, 'goal_stage2_g3', now, now);
    db.prepare(`
      INSERT INTO goals (id, name, type, grade, semester, period, target_date, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('goal_stage2_g3s2', '三年级下学期', '学期', '三年级', '下学期', '第二学段', null, 'goal_stage2_g3', now, now);
    db.prepare(`
      INSERT INTO goals (id, name, type, grade, semester, period, target_date, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('goal_stage2_g4', '四年级', '年级', '四年级', null, '第二学段', null, 'goal_stage2', now, now);
    db.prepare(`
      INSERT INTO goals (id, name, type, grade, semester, period, target_date, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('goal_stage2_g4s1', '四年级上学期', '学期', '四年级', '上学期', '第二学段', null, 'goal_stage2_g4', now, now);
    db.prepare(`
      INSERT INTO goals (id, name, type, grade, semester, period, target_date, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('goal_stage2_g4s2', '四年级下学期', '学期', '四年级', '下学期', '第二学段', null, 'goal_stage2_g4', now, now);

    // ========== 第三学段：小学5-6年级 ==========
    db.prepare(`
      INSERT INTO goals (id, name, type, grade, semester, period, target_date, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('goal_stage3', '第三学段目标', '学段', '5-6年级', null, '第三学段', null, 'goal_lifetime', now, now);
    db.prepare(`
      INSERT INTO goals (id, name, type, grade, semester, period, target_date, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('goal_stage3_g5', '五年级', '年级', '五年级', null, '第三学段', null, 'goal_stage3', now, now);
    db.prepare(`
      INSERT INTO goals (id, name, type, grade, semester, period, target_date, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('goal_stage3_g5s1', '五年级上学期', '学期', '五年级', '上学期', '第三学段', null, 'goal_stage3_g5', now, now);
    db.prepare(`
      INSERT INTO goals (id, name, type, grade, semester, period, target_date, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('goal_stage3_g5s2', '五年级下学期', '学期', '五年级', '下学期', '第三学段', null, 'goal_stage3_g5', now, now);
    db.prepare(`
      INSERT INTO goals (id, name, type, grade, semester, period, target_date, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('goal_stage3_g6', '六年级', '年级', '六年级', null, '第三学段', null, 'goal_stage3', now, now);
    db.prepare(`
      INSERT INTO goals (id, name, type, grade, semester, period, target_date, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('goal_stage3_g6s1', '六年级上学期', '学期', '六年级', '上学期', '第三学段', null, 'goal_stage3_g6', now, now);
    db.prepare(`
      INSERT INTO goals (id, name, type, grade, semester, period, target_date, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('goal_stage3_g6s2', '六年级下学期', '学期', '六年级', '下学期', '第三学段', null, 'goal_stage3_g6', now, now);

    // ========== 第四学段：初中7-9年级 ==========
    db.prepare(`
      INSERT INTO goals (id, name, type, grade, semester, period, target_date, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('goal_stage4', '第四学段目标', '学段', '7-9年级', null, '第四学段', null, 'goal_lifetime', now, now);

    // 小升初、中考、高考等升学目标
    db.prepare(`
      INSERT INTO goals (id, name, type, grade, semester, period, target_date, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('goal_xiaoshengchu', '小升初目标', '升学', null, null, null, null, 'goal_stage3', now, now);
    db.prepare(`
      INSERT INTO goals (id, name, type, grade, semester, period, target_date, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('goal_zhongkao', '中考目标', '升学', null, null, null, null, 'goal_stage4', now, now);
    db.prepare(`
      INSERT INTO goals (id, name, type, grade, semester, period, target_date, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('goal_gaokao', '高考目标', '升学', null, null, null, null, 'goal_lifetime', now, now);
  }

  // 插入默认成就
  const achievementCount = db.prepare('SELECT COUNT(*) as count FROM achievements').get() as { count: number };
  if (achievementCount.count === 0) {
    const achievements = [
      { id: 'ach_first_task', name: '初试身手', description: '完成第一个任务', icon: '🎯', type: 'task', condition_field: 'total_tasks', condition_value: 1, reward: 10 },
      { id: 'ach_10_tasks', name: '任务达人', description: '累计完成10个任务', icon: '📋', type: 'task', condition_field: 'total_tasks', condition_value: 10, reward: 50 },
      { id: 'ach_50_tasks', name: '任务大师', description: '累计完成50个任务', icon: '🏆', type: 'task', condition_field: 'total_tasks', condition_value: 50, reward: 200 },
      { id: 'ach_streak_3', name: '坚持不懈', description: '连续3天完成任务', icon: '🔥', type: 'streak', condition_field: 'streak_days', condition_value: 3, reward: 30 },
      { id: 'ach_streak_7', name: '一周之星', description: '连续7天完成任务', icon: '⭐', type: 'streak', condition_field: 'streak_days', condition_value: 7, reward: 100 },
      { id: 'ach_streak_30', name: '月度冠军', description: '连续30天完成任务', icon: '👑', type: 'streak', condition_field: 'streak_days', condition_value: 30, reward: 500 },
      { id: 'ach_level_5', name: '小有所成', description: '任意能力达到5级', icon: '🌱', type: 'level', condition_field: 'max_level', condition_value: 5, reward: 100 },
      { id: 'ach_level_8', name: '学业有成', description: '任意能力达到8级', icon: '🌟', type: 'level', condition_field: 'max_level', condition_value: 8, reward: 300 },
      { id: 'ach_complete', name: '达成目标', description: '任意能力达到满级', icon: '🎉', type: 'level', condition_field: 'max_level', condition_value: 10, reward: 1000 },
      { id: 'ach_all_subjects', name: '全面发展', description: '所有科目都有指标', icon: '📚', type: 'subject', condition_field: 'subject_count', condition_value: 10, reward: 200 },
    ];

    for (const ach of achievements) {
      db.prepare(`
        INSERT INTO achievements (id, name, description, icon, type, condition_field, condition_value, reward, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(ach.id, ach.name, ach.description, ach.icon, ach.type, ach.condition_field, ach.condition_value, ach.reward, now);
    }
  }

  // 插入目标-指标关联（学段阶段目标值，参照2022新课标）
  const giCount = db.prepare('SELECT COUNT(*) as count FROM goal_indicators').get() as { count: number };
  if (giCount.count === 0) {
    const insertGI = db.prepare(`
      INSERT OR IGNORE INTO goal_indicators (id, goal_id, indicator_id, stage_target, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    const addGI = (goalId: string, indicatorId: string, stageTarget: number) => {
      const id = `${goalId}_${indicatorId}`;
      insertGI.run(id, goalId, indicatorId, stageTarget, now, now);
    };

    // ========== 语文（指标与阶段独立关联） ==========
    // 识字量目标(字)：各阶段通过goal_indicators独立设置
    addGI('goal_stage1_g1', 'ind_cn_chars', 300);
    addGI('goal_stage1_g2', 'ind_cn_chars', 800);
    addGI('goal_stage1',    'ind_cn_chars', 800);
    addGI('goal_stage2',    'ind_cn_chars', 1600);
    addGI('goal_stage3',   'ind_cn_chars', 3000);
    addGI('goal_xiaoshengchu', 'ind_cn_chars', 3000);

    // 写作能力(级)
    addGI('goal_stage1', 'ind_cn_write', 1);
    addGI('goal_stage2', 'ind_cn_write', 2);
    addGI('goal_stage3', 'ind_cn_write', 3);
    addGI('goal_stage4', 'ind_cn_write', 5);
    addGI('goal_xiaoshengchu', 'ind_cn_write', 3);
    addGI('goal_zhongkao',     'ind_cn_write', 5);

    // 课外阅读(万字)：各阶段独立设置
    addGI('goal_stage1_g1', 'ind_cn_read', 5);
    addGI('goal_stage1_g2', 'ind_cn_read', 10);
    addGI('goal_stage1',    'ind_cn_read', 10);
    addGI('goal_stage2',   'ind_cn_read', 40);
    addGI('goal_stage3',   'ind_cn_read', 100);
    addGI('goal_xiaoshengchu', 'ind_cn_read', 100);

    // 古诗文积累(篇)
    addGI('goal_stage1', 'ind_cn_poetry', 15);
    addGI('goal_stage2', 'ind_cn_poetry', 60);
    addGI('goal_stage3', 'ind_cn_poetry', 120);
    addGI('goal_stage4', 'ind_cn_poetry', 160);

    // 阅读理解正确率(%)
    addGI('goal_stage1', 'ind_cn_read_rate', 90);
    addGI('goal_stage2', 'ind_cn_read_rate', 90);
    addGI('goal_stage3', 'ind_cn_read_rate', 92);
    addGI('goal_stage4', 'ind_cn_read_rate', 95);

    // ========== 数学 ==========
    // 计算能力（题/分）：各阶段独立设置
    addGI('goal_stage1_g1', 'ind_math_calc', 10);
    addGI('goal_stage1_g2', 'ind_math_calc', 20);
    addGI('goal_stage1',    'ind_math_calc', 20);
    addGI('goal_stage2',    'ind_math_calc', 30);
    addGI('goal_stage3',    'ind_math_calc', 50);
    addGI('goal_stage4',    'ind_math_calc_acc', 98);
    addGI('goal_xiaoshengchu', 'ind_math_calc', 50);
    addGI('goal_zhongkao',     'ind_math_calc_acc', 98);

    // 几何空间(级)
    addGI('goal_stage1', 'ind_math_geometry', 1);
    addGI('goal_stage2', 'ind_math_geometry', 2);
    addGI('goal_stage3', 'ind_math_geometry', 3);
    addGI('goal_stage4', 'ind_math_geometry', 5);

    // 解题应用(级)
    addGI('goal_stage1', 'ind_math_problem', 1);
    addGI('goal_stage2', 'ind_math_problem', 2);
    addGI('goal_stage3', 'ind_math_problem', 3);
    addGI('goal_stage4', 'ind_math_problem', 5);
    addGI('goal_zhongkao', 'ind_math_problem', 5);

    // 数据统计(级)
    addGI('goal_stage2', 'ind_math_data', 1);
    addGI('goal_stage3', 'ind_math_data', 2);
    addGI('goal_stage4', 'ind_math_data', 4);

    // ========== 英语（小学3年级起） ==========
    // 词汇量(词)：各阶段独立设置
    addGI('goal_stage2', 'ind_en_vocab', 200);
    addGI('goal_stage3', 'ind_en_vocab', 700);
    addGI('goal_stage4', 'ind_en_vocab_mid', 1500);
    addGI('goal_xiaoshengchu', 'ind_en_vocab', 700);
    addGI('goal_zhongkao',     'ind_en_vocab_mid', 1500);

    // 阅读(级)
    addGI('goal_stage2', 'ind_en_read', 1);
    addGI('goal_stage3', 'ind_en_read', 2);
    addGI('goal_stage4', 'ind_en_read', 4);
    addGI('goal_zhongkao', 'ind_en_read', 4);

    // 听力(级)
    addGI('goal_stage2', 'ind_en_listen', 1);
    addGI('goal_stage3', 'ind_en_listen', 2);
    addGI('goal_stage4', 'ind_en_listen', 4);

    // 写作(级)
    addGI('goal_stage3', 'ind_en_write', 1);
    addGI('goal_stage4', 'ind_en_write', 4);
    addGI('goal_zhongkao', 'ind_en_write', 4);

    // ========== 体育 ==========
    addGI('goal_stage1', 'ind_pe_fitness', 80);
    addGI('goal_stage2', 'ind_pe_fitness', 80);
    addGI('goal_stage3', 'ind_pe_fitness', 85);
    addGI('goal_xiaoshengchu', 'ind_pe_fitness', 85);

    // 跳绳(个/分)
    addGI('goal_stage1', 'ind_pe_jumprope', 50);
    addGI('goal_stage3', 'ind_pe_jumprope', 107);

    // 50米跑(秒，越小越好)
    addGI('goal_stage1', 'ind_pe_run', 11.5);
    addGI('goal_stage3', 'ind_pe_run', 9.5);

    // 立定跳远(米)
    addGI('goal_stage1', 'ind_pe_jump', 1.5);
    addGI('goal_stage3', 'ind_pe_jump', 1.8);

    // 肺活量(ml)
    addGI('goal_stage3', 'ind_pe_vital', 1800);
    addGI('goal_stage4', 'ind_pe_vital', 2500);

    // ========== 信息技术 ==========
    addGI('goal_stage2', 'ind_tech_computing', 1);
    addGI('goal_stage3', 'ind_tech_computing', 2);
    addGI('goal_stage4', 'ind_tech_computing', 4);
    addGI('goal_stage2', 'ind_tech_digital', 1);
    addGI('goal_stage3', 'ind_tech_digital', 3);
    addGI('goal_stage4', 'ind_tech_digital', 5);
    addGI('goal_stage3', 'ind_tech_digital_create', 1);
    addGI('goal_stage4', 'ind_tech_digital_create', 3);

    // ========== 科学素养 ==========
    addGI('goal_stage1', 'ind_sci_curiosity', 1);
    addGI('goal_stage2', 'ind_sci_curiosity', 2);
    addGI('goal_stage3', 'ind_sci_curiosity', 3);
    addGI('goal_stage4', 'ind_sci_curiosity', 5);
    addGI('goal_stage2', 'ind_sci_think', 1);
    addGI('goal_stage3', 'ind_sci_think', 2);
    addGI('goal_stage4', 'ind_sci_think', 4);
  }

  console.log('Database initialized successfully');
}

export { db, initDatabase };
