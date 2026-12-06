"use client";

import { useState, type InputHTMLAttributes } from "react";
import { Eye, EyeOff } from "lucide-react";

type PasswordInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  id: string;
};

export default function PasswordInput({
  id,
  className = "",
  ...inputProps
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="password-input-control">
      <input
        {...inputProps}
        id={id}
        type={visible ? "text" : "password"}
        className={`password-input-field ${className}`}
      />
      <button
        type="button"
        className="password-input-toggle"
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        aria-controls={id}
        onClick={() => setVisible((current) => !current)}
      >
        {visible
          ? <EyeOff size={18} aria-hidden="true" />
          : <Eye size={18} aria-hidden="true" />}
      </button>
    </div>
  );
}
