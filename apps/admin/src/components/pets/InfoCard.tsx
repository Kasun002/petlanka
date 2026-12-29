import Card from '../ui/Card';

interface Props {
  title: string;
  rows: [label: string, value: string][];
  children?: React.ReactNode;
}

export default function InfoCard({ title, rows, children }: Readonly<Props>) {
  return (
    <Card className="p-5">
      <h4 className="text-[11.5px] font-bold text-muted uppercase tracking-wide mb-2">{title}</h4>
      <dl>
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-start gap-3 py-2.5 border-b border-black/[0.05] last:border-0">
            <dt className="text-[12px] text-muted w-32 flex-shrink-0 pt-px">{label}</dt>
            <dd className="min-w-0 [overflow-wrap:anywhere] text-[13px] text-gray-800 font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      {children}
    </Card>
  );
}
