// 目标类型
export interface Goal {
  id: string;
  name: string;
  type: '工作目标' | '高考' | '中考' | '小升初' | '年级' | '学期' | '假期';
  grade?: string;
  semester?: string;
  period?: string;
  target_date?: string;
  parent_id?: string;
  children?: Goal[];
  created_at: string;
  updated_at: string;
}

// 科目类型
export interface Subject {
  id: string;
  name: string;
  category?: string;
  parent_id?: string;
  children?: Subject[];
  created_at: string;
  updated_at: string;
}

// 能力指标类型
export interface AbilityIndicator {
  id: string;
  subject_id: string;
  name: string;
  initial: number;
  current: number;
  target: number;
  level: number;
  unit?: string;
  description?: string;
  created_at: string;
  updated_at: string;
}

// 任务类型
export interface Task {
  id: string;
  title: string;
  description?: string;
  subject_id?: string;
  ability_indicator_id?: string;
  reward: number;
  type: '日常' | '挑战' | '假期' | '其他';
  frequency: '一次性' | '每日' | '每周' | '每月';
  status: '待完成' | '进行中' | '已完成' | '已取消';
  completed_at?: string;
  due_date?: string;
  created_at: string;
  updated_at: string;
  subject_name?: string;
  indicator_name?: string;
}

// 用户配置类型
export interface UserConfig {
  id: string;
  role: '家长' | '孩子';
  child_name?: string;
  current_grade?: string;
  academic_year?: string;
  preferences?: {
    theme: 'light' | 'dark';
    notifications: boolean;
    showProgress: boolean;
  };
  created_at: string;
  updated_at: string;
}

// 统计类型
export interface ProgressData {
  id: string;
  name: string;
  initial: number;
  current: number;
  target: number;
  level: number;
  unit?: string;
  progressPercent: number;
}

export interface GrowthCurve {
  date: string;
  value: number;
  task_id?: string;
}

export interface GapAnalysis {
  id: string;
  name: string;
  initial: number;
  current: number;
  target: number;
  level: number;
  unit?: string;
  gap: number;
  progressPercent: number;
}

export interface RadarData {
  name: string;
  current: number;
  target: number;
  level: number;
  progressPercent: number;
}

export interface OverviewStats {
  totalIndicators: number;
  avgProgress: number;
  totalTasks: number;
  completedTasks: number;
  completionRate: number;
}
