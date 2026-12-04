import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { useLocale } from "@/i18n/LocaleContext";

export default function TrainingChart({
  data,
}: {
  data: { session: number; accuracy: number }[];
}) {
  const { t } = useLocale();
  return (
    <ResponsiveContainer>
      <LineChart
        data={data}
        margin={{ top: 10, right: 10, bottom: 0, left: -20 }}
      >
        <XAxis
          dataKey="session"
          tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
        />
        <YAxis
          domain={[0, 100]}
          tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
        />
        <Tooltip
          contentStyle={{
            background: "hsl(var(--card))",
            border: "1px solid hsl(var(--border))",
            borderRadius: 8,
          }}
        />
        <Line
          type="linear"
          dataKey="accuracy"
          name={t("training.accuracy")}
          stroke="hsl(var(--accent))"
          strokeWidth={2}
          dot={{ r: 3 }}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
