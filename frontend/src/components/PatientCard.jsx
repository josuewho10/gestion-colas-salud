import TriageBadge from "./TriageBadge";

export default function PatientCard({ patient, isCurrent = false }) {
  return (
    <div
      className={`bg-white rounded-lg shadow-lg p-6 border-l-4 ${
        isCurrent ? "border-triage-1 animate-pulse-slow" : "border-gray-200"
      }`}
    >
      <div className="flex justify-between items-start mb-3">
        <div>
          <h3 className="text-xl font-bold text-gray-800">
            {patient.full_name}
          </h3>
          <p className="text-sm text-gray-500">Código: {patient.code}</p>
        </div>
        {patient.triage_level && <TriageBadge level={patient.triage_level} />}
      </div>

      <div className="space-y-2 text-sm">
        <p>
          <span className="font-semibold">Edad:</span> {patient.age || "N/A"}{" "}
          años
        </p>
        <p>
          <span className="font-semibold">Motivo:</span> {patient.reason}
        </p>
        <p>
          <span className="font-semibold">Espera:</span>{" "}
          {patient.waiting_minutes} min
        </p>
        {patient.specialty && (
          <p>
            <span className="font-semibold">Especialidad:</span>{" "}
            {patient.specialty}
          </p>
        )}
      </div>

      {isCurrent && (
        <div className="mt-4 bg-red-50 border border-red-200 rounded p-3">
          <p className="text-red-800 font-bold text-center">
            🔴 ATENCIÓN EN CURSO
          </p>
        </div>
      )}
    </div>
  );
}
