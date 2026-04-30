import { useState, useEffect } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar } from 'recharts';

interface AbilityIndicator {
  id: string;
  name: string;
  current: number;
  target: number;
  level: number;
  unit?: string;
  progressPercent: number;
}

interface GrowthCurve {
  date: string;
  value: number;
}

function Statistics() {
  const [indicators, setIndicators] = useState<AbilityIndicator[]>([]);
  const [selectedIndicator, setSelectedIndicator] = useState<string | null>(null);
  const [curveData, setCurveData] = useState<GrowthCurve[]>([]);

  const fetchIndicators = async () => {
    try {
      const res = await fetch('/api/ability-indicators');
      const data = await res.json();
      setIndicators(data);
    } catch (error) {
      console.error('Failed to fetch indicators:', error);
    }
  };

  const fetchCurve = async (indicatorId: string) => {
    try {
      const res = await fetch(`/api/stats/curve/${indicatorId}`);
      const data = await res.json();
      setCurveData(data);
    } catch (error) {
      console.error('Failed to fetch curve:', error);
    }
  };

  useEffect(() => {
    fetchIndicators();
  }, []);

  const handleIndicatorClick = async (indicatorId: string) => {
    setSelectedIndicator(indicatorId);
    await fetchCurve(indicatorId);
  };

  return (
    <div className="space-y-6">
      <h2 className="text-lg font-semibold text-slate-900">统计分析</h2>

      <div className="card">
        <h3 className="text-base font-medium text-slate-900 mb-4">能力指标详情</h3>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-200">
                <th className="text-left py-3 text-sm font-medium text-slate-600">名称</th>
                <th className="text-left py-3 text-sm font-medium text-slate-600">当前值</th>
                <th className="text-left py-3 text-sm font-medium text-slate-600">目标值</th>
                <th className="text-left py-3 text-sm font-medium text-slate-600">等级</th>
                <th className="text-left py-3 text-sm font-medium text-slate-600 w-48">进度</th>
                <th className="text-left py-3 text-sm font-medium text-slate-600">操作</th>
              </tr>
            </thead>
            <tbody>
              {indicators.map((indicator) => (
                <tr key={indicator.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="py-3 text-slate-900">{indicator.name}</td>
                  <td className="py-3 text-slate-900 font-medium">{indicator.current}</td>
                  <td className="py-3 text-slate-600">{indicator.target}</td>
                  <td className="py-3">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700">
                      Lv.{indicator.level}
                    </span>
                  </td>
                  <td className="py-3">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 bg-slate-100 rounded-full h-2">
                        <div
                          className="bg-blue-500 h-2 rounded-full transition-all"
                          style={{ width: `${Math.min((indicator.current / indicator.target) * 100, 100)}%` }}
                        />
                      </div>
                      <span className="text-xs text-slate-500 w-12">
                        {Math.round((indicator.current / indicator.target) * 100)}%
                      </span>
                    </div>
                  </td>
                  <td className="py-3">
                    <button
                      onClick={() => handleIndicatorClick(indicator.id)}
                      className="text-sm text-blue-600 hover:text-blue-800"
                    >
                      查看曲线
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {selectedIndicator && curveData.length > 0 && (
        <div className="card">
          <h3 className="text-base font-medium text-slate-900 mb-4">成长曲线</h3>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={curveData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="date" stroke="#64748b" />
              <YAxis stroke="#64748b" />
              <Tooltip contentStyle={{ backgroundColor: '#fff', border: '1px solid #e2e8f0', borderRadius: '8px' }} />
              <Legend />
              <Line type="monotone" dataKey="value" stroke="#3b82f6" strokeWidth={2} dot={{ fill: '#3b82f6' }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {indicators.length > 0 && (
        <div className="card">
          <h3 className="text-base font-medium text-slate-900 mb-4">能力雷达图</h3>
          <ResponsiveContainer width="100%" height={400}>
            <RadarChart cx="50%" cy="50%" outerRadius="80%" data={indicators}>
              <PolarGrid stroke="#e2e8f0" />
              <PolarAngleAxis dataKey="name" stroke="#64748b" />
              <PolarRadiusAxis angle={30} domain={[0, 100]} stroke="#64748b" />
              <Radar name="当前值" dataKey="current" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.3} />
              <Radar name="目标值" dataKey="target" stroke="#10b981" fill="#10b981" fillOpacity={0.1} />
              <Legend />
              <Tooltip contentStyle={{ backgroundColor: '#fff', border: '1px solid #e2e8f0', borderRadius: '8px' }} />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

export default Statistics;
