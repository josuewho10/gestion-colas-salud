import axios from "axios";

const API_BASE_URL = "http://127.0.0.1:8000/api";

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// Pacientes
export const getPatients = () => api.get("/patients/");
export const createPatient = (data) => api.post("/patients/", data);

// Triaje
export const createTriage = (data) => api.post("/triage/", data);

// Cola
export const getQueue = () => api.get("/queue/");
export const getCalledPatients = () => api.get("/called/");

// Consultorios
export const getConsultorios = () => api.get("/consultorios/");
export const callNext = (consultorioId) =>
  api.post(`/call-next/${consultorioId}/`);
export const finishAttention = (attentionId) =>
  api.post(`/finish-attention/${attentionId}/`);

// Especialidades
export const getSpecialties = () => api.get("/specialties/");

// Métricas
export const getMetrics = () => api.get("/metrics/");

// Escenario de demostración
export const loadDemo = () => api.post("/demo/load/");

export default api;
