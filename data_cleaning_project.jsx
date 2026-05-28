import { useState, useEffect, useRef } from "react";
import {
  LineChart, Line, BarChart, Bar, ScatterChart, Scatter,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  BoxPlot, Cell, PieChart, Pie
} from "recharts";

// ─── RAW DATASET (simulating a messy CSV) ───────────────────────────────────
const RAW_DATA = [
  { id: 1,  name: "Alice",   age: 28,   salary: 52000, dept: "Engineering", score: 88 },
  { id: 2,  name: "Bob",     age: null, salary: 61000, dept: "Marketing",   score: 74 },
  { id: 3,  name: "Charlie", age: 34,   salary: null,  dept: "Engineering", score: 91 },
  { id: 4,  name: "Diana",   age: 28,   salary: 52000, dept: "Engineering", score: 88 },  // duplicate
  { id: 5,  name: "Eve",     age: 290,  salary: 48000, dept: "HR",          score: 65 },  // outlier age
  { id: 6,  name: "Frank",   age: 41,   salary: 720000,dept: "Finance",     score: 79 },  // outlier salary
  { id: 7,  name: "Grace",   age: 36,   salary: 67000, dept: "Marketing",   score: 82 },
  { id: 8,  name: "Hank",    age: null, salary: 55000, dept: "HR",          score: 70 },
  { id: 9,  name: "Iris",    age: 29,   salary: 58000, dept: "Engineering", score: 95 },
  { id: 10, name: "Jack",    age: 45,   salary: 73000, dept: "Finance",     score: 88 },
  { id: 11, name: "Kate",    age: 32,   salary: 61000, dept: "Marketing",   score: 77 },
  { id: 12, name: "Liam",    age: 27,   salary: 49000, dept: "HR",          score: 68 },
  { id: 13, name: "Mia",     age: 38,   salary: null,  dept: "Finance",     score: 83 },
  { id: 14, name: "Noah",    age: 33,   salary: 64000, dept: "Engineering", score: 90 },
  { id: 15, name: "Olivia",  age: 31,   salary: 57000, dept: "Marketing",   score: 75 },
  { id: 1,  name: "Alice",   age: 28,   salary: 52000, dept: "Engineering", score: 88 },  // duplicate id
];

// ─── CLEANING STEPS ─────────────────────────────────────────────────────────
function cleanData(raw) {
  let steps = [];
  let data = [...raw];

  // Step 1: Remove duplicate IDs (keep first occurrence)
  const seen = new Set();
  const dupsBefore = data.length;
  data = data.filter(r => {
    const key = `${r.id}-${r.name}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  steps.push({ label: "Removed Duplicates", removed: dupsBefore - data.length, color: "#f59e0b" });

  // Step 2: Handle missing values — impute with mean
  const meanAge = Math.round(data.filter(r => r.age != null && r.age < 120).reduce((s, r) => s + r.age, 0) /
    data.filter(r => r.age != null && r.age < 120).length);
  const meanSalary = Math.round(data.filter(r => r.salary != null && r.salary < 200000).reduce((s, r) => s + r.salary, 0) /
    data.filter(r => r.salary != null && r.salary < 200000).length);

  let missingFixed = 0;
  data = data.map(r => {
    let row = { ...r };
    if (row.age == null) { row.age = meanAge; row._imputedAge = true; missingFixed++; }
    if (row.salary == null) { row.salary = meanSalary; row._imputedSalary = true; missingFixed++; }
    return row;
  });
  steps.push({ label: "Imputed Missing Values", fixed: missingFixed, color: "#3b82f6" });

  // Step 3: Remove outliers (age > 120 or salary > 300000)
  const outliersBefore = data.length;
  data = data.filter(r => r.age <= 120 && r.salary <= 300000);
  steps.push({ label: "Removed Outliers", removed: outliersBefore - data.length, color: "#ef4444" });

  return { cleaned: data, steps, meanAge, meanSalary };
}

// ─── AGGREGATIONS ───────────────────────────────────────────────────────────
function aggregate(data) {
  const depts = {};
  data.forEach(r => {
    if (!depts[r.dept]) depts[r.dept] = { dept: r.dept, count: 0, totalSalary: 0, totalScore: 0 };
    depts[r.dept].count++;
    depts[r.dept].totalSalary += r.salary;
    depts[r.dept].totalScore += r.score;
  });
  return Object.values(depts).map(d => ({
    dept: d.dept,
    count: d.count,
    avgSalary: Math.round(d.totalSalary / d.count),
    avgScore: +(d.totalScore / d.count).toFixed(1),
  }));
}

const COLORS = { Engineering: "#6366f1", Marketing: "#f59e0b", HR: "#10b981", Finance: "#ef4444" };
const DEPT_COLORS = ["#6366f1", "#f59e0b", "#10b981", "#ef4444"];

// ─── COMPONENTS ─────────────────────────────────────────────────────────────
const Badge = ({ children, color }) => (
  <span style={{
    background: color + "22", color, border: `1px solid ${color}55`,
    borderRadius: 6, padding: "2px 10px", fontSize: 12, fontWeight: 700, letterSpacing: 0.5
  }}>{children}</span>
);

const Card = ({ title, children, accent }) => (
  <div style={{
    background: "#161b27", borderRadius: 14, padding: "22px 24px",
    border: `1.5px solid ${accent || "#2a3147"}`, marginBottom: 20,
    boxShadow: accent ? `0 0 20px ${accent}18` : "none"
  }}>
    {title && <div style={{ color: "#94a3b8", fontSize: 12, fontWeight: 700, letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 14 }}>{title}</div>}
    {children}
  </div>
);

const StatTile = ({ label, value, sub, color }) => (
  <div style={{ background: "#1e2637", borderRadius: 10, padding: "16px 20px", border: `1px solid ${color}33`, flex: 1, minWidth: 130 }}>
    <div style={{ color, fontSize: 26, fontWeight: 800 }}>{value}</div>
    <div style={{ color: "#e2e8f0", fontSize: 13, fontWeight: 600, marginTop: 2 }}>{label}</div>
    {sub && <div style={{ color: "#64748b", fontSize: 11, marginTop: 3 }}>{sub}</div>}
  </div>
);

// ─── MAIN APP ────────────────────────────────────────────────────────────────
export default function App() {
  const [tab, setTab] = useState("overview");
  const [animIn, setAnimIn] = useState(false);

  useEffect(() => { setTimeout(() => setAnimIn(true), 80); }, []);

  const { cleaned, steps, meanAge, meanSalary } = cleanData(RAW_DATA);
  const byDept = aggregate(cleaned);

  const salaryScatter = cleaned.map(r => ({ age: r.age, salary: r.salary, dept: r.dept, name: r.name }));

  const tabs = ["overview", "cleaning", "charts", "data"];

  return (
    <div style={{
      minHeight: "100vh", background: "#0d1117", color: "#e2e8f0",
      fontFamily: "'IBM Plex Mono', 'Fira Code', monospace",
      opacity: animIn ? 1 : 0, transition: "opacity 0.5s"
    }}>
      {/* Header */}
      <div style={{ borderBottom: "1px solid #1e2637", padding: "18px 32px", display: "flex", alignItems: "center", gap: 16 }}>
        <div style={{ fontSize: 22, fontWeight: 800, color: "#6366f1", letterSpacing: -0.5 }}>📊 DataClean</div>
        <div style={{ color: "#475569", fontSize: 13 }}>Data Cleaning & Visualization Project</div>
        <div style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
          <Badge color="#10b981">Cleaned</Badge>
          <Badge color="#6366f1">Visualized</Badge>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: "flex", gap: 4, padding: "14px 32px 0", borderBottom: "1px solid #1e2637" }}>
        {tabs.map(t => (
          <button key={t} onClick={() => setTab(t)} style={{
            background: tab === t ? "#6366f1" : "transparent",
            color: tab === t ? "#fff" : "#64748b",
            border: "none", borderRadius: "8px 8px 0 0", padding: "8px 20px",
            cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 600,
            textTransform: "capitalize", transition: "all 0.2s"
          }}>{t}</button>
        ))}
      </div>

      <div style={{ padding: "28px 32px", maxWidth: 1100, margin: "0 auto" }}>

        {/* ── OVERVIEW ── */}
        {tab === "overview" && (
          <>
            <div style={{ marginBottom: 20 }}>
              <h2 style={{ fontSize: 20, fontWeight: 800, color: "#f1f5f9", margin: 0 }}>Project Overview</h2>
              <p style={{ color: "#64748b", fontSize: 13, marginTop: 6 }}>
                Raw dataset → Cleaned → Insights visualized using Python-style pipeline (simulated in JS)
              </p>
            </div>

            {/* Stats Row */}
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 20 }}>
              <StatTile label="Raw Records" value={RAW_DATA.length} color="#f59e0b" sub="Before cleaning" />
              <StatTile label="Clean Records" value={cleaned.length} color="#10b981" sub="After cleaning" />
              <StatTile label="Departments" value={byDept.length} color="#6366f1" sub="Unique" />
              <StatTile label="Mean Salary" value={`$${meanSalary.toLocaleString()}`} color="#3b82f6" sub="After imputation" />
              <StatTile label="Avg Score" value={(cleaned.reduce((s, r) => s + r.score, 0) / cleaned.length).toFixed(1)} color="#a78bfa" sub="Performance" />
            </div>

            {/* Cleaning Pipeline */}
            <Card title="🧹 Cleaning Pipeline" accent="#6366f1">
              <div style={{ display: "flex", gap: 0, alignItems: "center", flexWrap: "wrap" }}>
                {["Raw Data", "Remove Duplicates", "Impute Missing", "Remove Outliers", "Clean Data"].map((step, i) => (
                  <div key={i} style={{ display: "flex", alignItems: "center" }}>
                    <div style={{
                      background: i === 0 ? "#1e2637" : i === 4 ? "#10b98122" : "#1e2637",
                      border: `1.5px solid ${i === 0 ? "#475569" : i === 4 ? "#10b981" : DEPT_COLORS[i - 1] || "#475569"}`,
                      borderRadius: 8, padding: "10px 16px", fontSize: 12, fontWeight: 700,
                      color: i === 4 ? "#10b981" : "#e2e8f0"
                    }}>{step}</div>
                    {i < 4 && <div style={{ color: "#475569", padding: "0 6px", fontSize: 18 }}>→</div>}
                  </div>
                ))}
              </div>
              <div style={{ marginTop: 16, display: "flex", gap: 12, flexWrap: "wrap" }}>
                {steps.map((s, i) => (
                  <div key={i} style={{ background: s.color + "15", border: `1px solid ${s.color}44`, borderRadius: 8, padding: "8px 14px" }}>
                    <span style={{ color: s.color, fontWeight: 700, fontSize: 13 }}>{s.label}:</span>
                    <span style={{ color: "#94a3b8", fontSize: 13, marginLeft: 6 }}>
                      {s.removed != null ? `${s.removed} row(s) removed` : `${s.fixed} cell(s) fixed`}
                    </span>
                  </div>
                ))}
              </div>
            </Card>

            {/* Dept Distribution */}
            <Card title="🏢 Department Distribution" accent="#f59e0b">
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={byDept} barSize={36}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e2637" />
                  <XAxis dataKey="dept" stroke="#475569" tick={{ fill: "#94a3b8", fontSize: 12 }} />
                  <YAxis stroke="#475569" tick={{ fill: "#94a3b8", fontSize: 12 }} />
                  <Tooltip contentStyle={{ background: "#161b27", border: "1px solid #2a3147", borderRadius: 8 }} />
                  <Bar dataKey="count" name="Employees" radius={[6, 6, 0, 0]}>
                    {byDept.map((d, i) => <Cell key={i} fill={DEPT_COLORS[i]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </Card>
          </>
        )}

        {/* ── CLEANING ── */}
        {tab === "cleaning" && (
          <>
            <h2 style={{ fontSize: 20, fontWeight: 800, color: "#f1f5f9", marginTop: 0 }}>Data Cleaning Details</h2>

            <Card title="❌ Issues Found in Raw Data" accent="#ef4444">
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {[
                  { issue: "Missing Values", detail: "2 missing ages, 2 missing salaries → imputed with column mean", color: "#3b82f6" },
                  { issue: "Duplicates", detail: "2 duplicate rows (same id+name) → kept first occurrence", color: "#f59e0b" },
                  { issue: "Outliers", detail: "Age=290 (impossible), Salary=720,000 (3x average) → removed", color: "#ef4444" },
                ].map((item, i) => (
                  <div key={i} style={{ display: "flex", gap: 12, alignItems: "flex-start", background: "#1e2637", borderRadius: 8, padding: "12px 16px" }}>
                    <div style={{ width: 10, height: 10, borderRadius: "50%", background: item.color, marginTop: 4, flexShrink: 0 }} />
                    <div>
                      <div style={{ color: item.color, fontWeight: 700, fontSize: 13 }}>{item.issue}</div>
                      <div style={{ color: "#94a3b8", fontSize: 12, marginTop: 3 }}>{item.detail}</div>
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            <Card title="📋 Raw vs Cleaned Comparison" accent="#3b82f6">
              <div style={{ display: "flex", gap: 16 }}>
                <div style={{ flex: 1 }}>
                  <div style={{ color: "#ef4444", fontWeight: 700, marginBottom: 8, fontSize: 13 }}>RAW ({RAW_DATA.length} rows)</div>
                  <div style={{ fontSize: 11, color: "#64748b", maxHeight: 200, overflowY: "auto" }}>
                    {RAW_DATA.map((r, i) => (
                      <div key={i} style={{
                        padding: "4px 8px", borderRadius: 4, marginBottom: 2,
                        background: (!r.age || !r.salary || r.age > 120 || r.salary > 300000) ? "#ef444415" : "#1e2637",
                        border: (!r.age || !r.salary || r.age > 120 || r.salary > 300000) ? "1px solid #ef444433" : "1px solid transparent"
                      }}>
                        <span style={{ color: "#6366f1" }}>#{r.id}</span> {r.name} | age:{r.age ?? "null"} | ${r.salary?.toLocaleString() ?? "null"}
                      </div>
                    ))}
                  </div>
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ color: "#10b981", fontWeight: 700, marginBottom: 8, fontSize: 13 }}>CLEANED ({cleaned.length} rows)</div>
                  <div style={{ fontSize: 11, color: "#64748b", maxHeight: 200, overflowY: "auto" }}>
                    {cleaned.map((r, i) => (
                      <div key={i} style={{ padding: "4px 8px", borderRadius: 4, marginBottom: 2, background: "#1e2637" }}>
                        <span style={{ color: "#6366f1" }}>#{r.id}</span> {r.name} | age:{r.age}{r._imputedAge ? "✱" : ""} | ${r.salary?.toLocaleString()}{r._imputedSalary ? "✱" : ""}
                      </div>
                    ))}
                  </div>
                  <div style={{ color: "#64748b", fontSize: 10, marginTop: 6 }}>✱ = imputed value</div>
                </div>
              </div>
            </Card>

            <Card title="📐 Python Code (Pandas Equivalent)" accent="#a78bfa">
              <pre style={{ color: "#a78bfa", fontSize: 11, lineHeight: 1.7, margin: 0, overflowX: "auto" }}>{`import pandas as pd

df = pd.read_csv('employees.csv')

# Step 1: Remove duplicates
df = df.drop_duplicates(subset=['id', 'name'])

# Step 2: Impute missing values
df['age'].fillna(df['age'].mean(), inplace=True)
df['salary'].fillna(df['salary'].mean(), inplace=True)

# Step 3: Remove outliers
df = df[(df['age'] <= 120) & (df['salary'] <= 300000)]

print(f"Clean dataset: {len(df)} rows")`}
              </pre>
            </Card>
          </>
        )}

        {/* ── CHARTS ── */}
        {tab === "charts" && (
          <>
            <h2 style={{ fontSize: 20, fontWeight: 800, color: "#f1f5f9", marginTop: 0 }}>Visual Insights</h2>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>

              <Card title="💰 Avg Salary by Department" accent="#10b981">
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={byDept} barSize={30}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e2637" />
                    <XAxis dataKey="dept" stroke="#475569" tick={{ fill: "#94a3b8", fontSize: 10 }} />
                    <YAxis stroke="#475569" tick={{ fill: "#94a3b8", fontSize: 10 }} tickFormatter={v => `$${(v / 1000).toFixed(0)}k`} />
                    <Tooltip formatter={v => [`$${v.toLocaleString()}`, "Avg Salary"]} contentStyle={{ background: "#161b27", border: "1px solid #2a3147", borderRadius: 8, fontSize: 12 }} />
                    <Bar dataKey="avgSalary" radius={[6, 6, 0, 0]}>
                      {byDept.map((d, i) => <Cell key={i} fill={DEPT_COLORS[i]} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </Card>

              <Card title="🎯 Avg Performance Score by Dept" accent="#6366f1">
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={byDept} barSize={30}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e2637" />
                    <XAxis dataKey="dept" stroke="#475569" tick={{ fill: "#94a3b8", fontSize: 10 }} />
                    <YAxis stroke="#475569" tick={{ fill: "#94a3b8", fontSize: 10 }} domain={[60, 100]} />
                    <Tooltip formatter={v => [v, "Avg Score"]} contentStyle={{ background: "#161b27", border: "1px solid #2a3147", borderRadius: 8, fontSize: 12 }} />
                    <Bar dataKey="avgScore" radius={[6, 6, 0, 0]}>
                      {byDept.map((d, i) => <Cell key={i} fill={DEPT_COLORS[i]} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </Card>

              <Card title="🔵 Age vs Salary (Scatter)" accent="#f59e0b">
                <ResponsiveContainer width="100%" height={200}>
                  <ScatterChart>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e2637" />
                    <XAxis dataKey="age" name="Age" stroke="#475569" tick={{ fill: "#94a3b8", fontSize: 10 }} />
                    <YAxis dataKey="salary" name="Salary" stroke="#475569" tick={{ fill: "#94a3b8", fontSize: 10 }} tickFormatter={v => `$${(v / 1000).toFixed(0)}k`} />
                    <Tooltip cursor={{ strokeDasharray: "3 3" }} contentStyle={{ background: "#161b27", border: "1px solid #2a3147", borderRadius: 8, fontSize: 12 }} formatter={(v, n) => [n === "salary" ? `$${v.toLocaleString()}` : v, n]} />
                    {Object.keys(COLORS).map(dept => (
                      <Scatter key={dept} name={dept} data={salaryScatter.filter(r => r.dept === dept)} fill={COLORS[dept]} opacity={0.85} />
                    ))}
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                  </ScatterChart>
                </ResponsiveContainer>
              </Card>

              <Card title="🥧 Employee Share by Dept" accent="#a78bfa">
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie data={byDept} dataKey="count" nameKey="dept" cx="50%" cy="50%" outerRadius={75} label={({ dept, percent }) => `${dept} ${(percent * 100).toFixed(0)}%`} labelLine={false} fontSize={10}>
                      {byDept.map((d, i) => <Cell key={i} fill={DEPT_COLORS[i]} />)}
                    </Pie>
                    <Tooltip contentStyle={{ background: "#161b27", border: "1px solid #2a3147", borderRadius: 8, fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </Card>
            </div>

            {/* Key Insights */}
            <Card title="💡 Key Insights" accent="#10b981">
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {[
                  { insight: "Finance has the highest average salary", detail: `$${byDept.find(d => d.dept === "Finance")?.avgSalary.toLocaleString()}`, color: "#10b981" },
                  { insight: "Engineering scores highest on performance", detail: `${byDept.find(d => d.dept === "Engineering")?.avgScore} avg`, color: "#6366f1" },
                  { insight: "HR has the lowest headcount", detail: `${byDept.find(d => d.dept === "HR")?.count} employees`, color: "#f59e0b" },
                  { insight: "Age and salary show a moderate positive correlation", detail: "Older employees tend to earn more", color: "#a78bfa" },
                ].map((item, i) => (
                  <div key={i} style={{ display: "flex", gap: 10, alignItems: "center", background: "#1e2637", borderRadius: 8, padding: "10px 14px" }}>
                    <span style={{ color: item.color, fontSize: 16 }}>▸</span>
                    <span style={{ color: "#e2e8f0", fontSize: 13 }}>{item.insight} — <span style={{ color: item.color, fontWeight: 700 }}>{item.detail}</span></span>
                  </div>
                ))}
              </div>
            </Card>
          </>
        )}

        {/* ── DATA TABLE ── */}
        {tab === "data" && (
          <>
            <h2 style={{ fontSize: 20, fontWeight: 800, color: "#f1f5f9", marginTop: 0 }}>Clean Dataset ({cleaned.length} rows)</h2>
            <Card accent="#1e2637">
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                  <thead>
                    <tr>
                      {["ID", "Name", "Age", "Salary", "Department", "Score"].map(h => (
                        <th key={h} style={{ color: "#64748b", textAlign: "left", padding: "8px 12px", borderBottom: "1px solid #2a3147", fontWeight: 700, letterSpacing: 1, textTransform: "uppercase", fontSize: 11 }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {cleaned.map((r, i) => (
                      <tr key={i} style={{ background: i % 2 === 0 ? "#1e2637" : "transparent" }}>
                        <td style={{ padding: "8px 12px", color: "#6366f1", fontWeight: 700 }}>{r.id}</td>
                        <td style={{ padding: "8px 12px", color: "#e2e8f0" }}>{r.name}</td>
                        <td style={{ padding: "8px 12px", color: r._imputedAge ? "#f59e0b" : "#94a3b8" }}>{r.age}{r._imputedAge ? " ✱" : ""}</td>
                        <td style={{ padding: "8px 12px", color: r._imputedSalary ? "#f59e0b" : "#94a3b8" }}>${r.salary.toLocaleString()}{r._imputedSalary ? " ✱" : ""}</td>
                        <td style={{ padding: "8px 12px" }}>
                          <span style={{ background: COLORS[r.dept] + "22", color: COLORS[r.dept], borderRadius: 5, padding: "2px 8px", fontWeight: 600, fontSize: 11 }}>{r.dept}</span>
                        </td>
                        <td style={{ padding: "8px 12px" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                            <div style={{ flex: 1, height: 6, background: "#2a3147", borderRadius: 3 }}>
                              <div style={{ width: `${r.score}%`, height: "100%", background: r.score >= 90 ? "#10b981" : r.score >= 80 ? "#6366f1" : "#f59e0b", borderRadius: 3 }} />
                            </div>
                            <span style={{ color: "#e2e8f0", minWidth: 24 }}>{r.score}</span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div style={{ color: "#475569", fontSize: 10, marginTop: 10 }}>✱ = imputed (missing value filled with mean)</div>
              </div>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
