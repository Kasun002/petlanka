import type { UseFormRegisterReturn } from 'react-hook-form';

interface Props {
  legend: string;
  options: { value: string; label: string }[];
  field: UseFormRegisterReturn;
  className?: string;
}

/** Native radios drawn as the design's chips. */
export default function ChipGroup({ legend, options, field, className = '' }: Readonly<Props>) {
  return (
    <fieldset className="min-w-0">
      <legend className="text-[13px] font-semibold text-[#4A4F4C] mb-2.5">{legend}</legend>
      <div className={`flex flex-wrap gap-2.5 ${className}`}>
        {options.map((option) => (
          <label key={option.value} className="flex-1 cursor-pointer">
            <input type="radio" value={option.value} className="peer sr-only" {...field} />
            <span className="flex items-center justify-center min-h-[46px] px-2 break-words rounded-xl border border-black/[0.14] bg-white text-center text-[13.5px] font-semibold text-[#6E6A5F] peer-checked:bg-primary peer-checked:border-primary peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-orange">
              {option.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
