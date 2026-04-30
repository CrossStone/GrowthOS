import express from 'express';
import cors from 'cors';
import { initDatabase } from './database.js';

// 初始化数据库
initDatabase();

const app = express();
const PORT = process.env.PORT || 3001;

// 中间件
app.use(cors());
app.use(express.json());

// 导入路由
import goalsRouter from './routes/goals.js';
import subjectsRouter from './routes/subjects.js';
import abilityIndicatorsRouter from './routes/ability-indicators.js';
import tasksRouter from './routes/tasks.js';
import statsRouter from './routes/stats.js';
import configRouter from './routes/config.js';
import achievementsRouter from './routes/achievements.js';
import goalIndicatorsRouter from './routes/goal-indicators.js';

// API 路由
app.use('/api/goals', goalsRouter);
app.use('/api/subjects', subjectsRouter);
app.use('/api/ability-indicators', abilityIndicatorsRouter);
app.use('/api/tasks', tasksRouter);
app.use('/api/stats', statsRouter);
app.use('/api/config', configRouter);
app.use('/api/achievements', achievementsRouter);
app.use('/api/goal-indicators', goalIndicatorsRouter);

// 健康检查
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// 启动服务器
app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
