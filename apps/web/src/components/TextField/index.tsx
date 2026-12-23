import type { TextFieldProps } from './types';

export function TextField({ label, ...props }: TextFieldProps) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <input
        className="mt-1 block w-full rounded-md border border-line bg-white px-3 py-2 text-base font-normal"
        {...props}
      />
    </label>
  );
}
