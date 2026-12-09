import { AlertCircle } from "lucide-react";

/**
 * Mensaje de error de un campo de formulario.
 * No renderiza nada si no hay error o si el campo aún no fue tocado.
 */
export default function FieldError({ message, show = true }) {
  if (!message || !show) return null;
  return (
    <p
      role="alert"
      className="mt-1.5 flex items-start gap-1.5 text-xs font-semibold text-rose-600"
    >
      <AlertCircle size={13} className="mt-px shrink-0" />
      <span>{message}</span>
    </p>
  );
}
