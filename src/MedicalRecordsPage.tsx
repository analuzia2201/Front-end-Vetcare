import { useState, useEffect, useCallback } from 'react';
import Sidebar from './Sidebar';
import { apiGet, apiPost, apiPatch, asArray } from './api';
import './index.css';

interface MedicalRecord {
  id?: string;
  diagnosis: string;
  observations?: string;
  procedures?: string;
  pet?: { id?: string; name?: string; species?: string };
  appointment?: { id?: string; scheduledAt?: string; reason?: string };
  createdAt?: string;
}

interface MedicalRecordsPageProps {
  onNavigate: (page: string) => void;
}

export default function MedicalRecordsPage({ onNavigate }: MedicalRecordsPageProps) {
  const [records, setRecords] = useState<MedicalRecord[]>([]);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] =useState('')
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editing, setEditing] = useState<MedicalRecord | null>(null);

  // Form de criação
  const [fPetId, setFPetId] = useState('');
  const [fAppointmentId, setFAppointmentId] = useState('');
  const [fDiagnosis, setFDiagnosis] = useState('');
  const [fObservations, setFObservations] = useState('');
  const [fProcedures, setFProcedures] = useState('');

  // Form de edição
  const [eDiagnosis, setEDiagnosis] = useState('');
  const [eObservations, setEObservations] = useState('');
  const [eProcedures, setEProcedures] = useState('');

  const handleUnauthorized = useCallback(() => onNavigate('login'), [onNavigate]);

  const loadRecords = async () => {
    setIsLoading(true);
    setError('');
    try {
      // Busca prontuários de todos os pets cadastrados
      let petsData: any[] = [];
      try {
        petsData = asArray(await apiGet('/pets', handleUnauthorized), 'pets', 'data');
      } catch {
        /* segue sem pets */
      }
      const recordLists = await Promise.all(
        petsData.map((p) =>
          apiGet(`/pets/${p.id}/medical-records`, handleUnauthorized).catch(() => []),
        ),
      );
      const flat = recordLists.flatMap((r) => asArray<MedicalRecord>(r, 'medicalRecords', 'data'));
      setRecords(flat);
    } catch (e: any) {
      setError(e?.message || 'Erro ao carregar prontuários.');
    } finally {
      setIsLoading(false);
    }
  };

  const loadAppointments = async () => {
    try {
      const data = await apiGet('/appointments', handleUnauthorized);
      setAppointments(asArray(data, 'appointments', 'data'));
    } catch {
      setAppointments([]);
    }
  };

  useEffect(() => {
    loadRecords();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fAppointmentId || !fDiagnosis) return;
    setIsLoading(true);
    try {
      await apiPost(
        `/appointments/${fAppointmentId}/medical-record`,
        {
          ...(fPetId ? { petId: fPetId } : {}),
          diagnosis: fDiagnosis,
          observations: fObservations,
          procedures: fProcedures,
        },
        handleUnauthorized,
      );
      setIsCreateOpen(false);
      setFPetId('');
      setFAppointmentId('');
      setFDiagnosis('');
      setFObservations('');
      setFProcedures('');
      await loadRecords();
      setSuccessMessage('Prontuário registrado com sucesso!');
    } catch (err: any) {
      setSuccessMessage('');
      alert(err?.message || 'Erro ao registrar prontuário.');
    } finally {
      setIsLoading(false);
    }
  };

  const openEdit = (r: MedicalRecord) => {
    setEditing(r);
    setEDiagnosis(r.diagnosis || '');
    setEObservations(r.observations || '');
    setEProcedures(r.procedures || '');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing?.id) return;
    setIsLoading(true);
    try {
      await apiPatch(
        `/medical-records/${editing.id}`,
        { diagnosis: eDiagnosis, observations: eObservations, procedures: eProcedures },
        handleUnauthorized,
      );
      setEditing(null);
      await loadRecords();
      alert('Prontuário atualizado!');
    } catch (err: any) {
      alert(err?.message || 'Erro ao atualizar prontuário.');
    } finally {
      setIsLoading(false);
    }
  };

  const filtered = records.filter((r) => {
    const term = searchTerm.toLowerCase();
    return (
      (r.pet?.name || '').toLowerCase().includes(term) ||
      r.diagnosis.toLowerCase().includes(term) ||
      (r.procedures || '').toLowerCase().includes(term)
    );
  });

  return (
    <div className="flex h-screen bg-[#F4F6F5] font-sans text-gray-700 overflow-hidden">
      <Sidebar activePage="prontuarios" onNavigate={onNavigate} />

      <div className="flex-1 flex flex-col overflow-y-auto">
        <header className="h-16 bg-white border-b border-gray-200 px-8 flex items-center justify-between shrink-0">
          <div className="relative w-96">
            <svg className="absolute left-3.5 top-2.5 text-gray-400" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por pet, diagnóstico ou procedimento..."
              className="w-full pl-10 pr-4 py-2 bg-gray-100 rounded-xl text-xs text-gray-600 focus:outline-none focus:ring-1 focus:ring-[#0E5C47]"
            />
          </div>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-[#D5EBE3] text-[#0E5C47] text-xs font-bold flex items-center justify-center">AD</div>
            <div className="text-left">
              <p className="text-xs font-bold text-gray-800 leading-tight">Administrador</p>
              <p className="text-[0.68rem] text-gray-400 leading-tight">Gestão da clínica</p>
            </div>
          </div>
        </header>

        <main className="p-8 max-w-7xl mx-auto w-full space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-[#1F2937]">Prontuários / Atendimento</h1>
              <p className="text-xs text-gray-500 mt-0.5">Registros clínicos vinculados às consultas realizadas.</p>
            </div>
            <button
              type="button"
              onClick={() => {
                loadAppointments();
                setIsCreateOpen(true);
              }}
              className="px-4 py-2.5 bg-[#0E5C47] hover:bg-[#0B4A39] text-white rounded-xl text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              Novo Prontuário
            </button>
          </div>

          {error && <div className="p-3 bg-red-50 text-red-600 rounded-xl text-xs">{error}</div>}

          <div className="grid gap-4 md:grid-cols-2">
            {isLoading ? (
              <div className="md:col-span-2 bg-white rounded-3xl p-12 text-center text-xs text-gray-400 border border-gray-100">Carregando prontuários...</div>
            ) : filtered.length === 0 ? (
              <div className="md:col-span-2 bg-white rounded-3xl p-12 text-center text-xs text-gray-400 border border-gray-100">Nenhum prontuário encontrado.</div>
            ) : (
              filtered.map((r) => (
                <div key={r.id} className="bg-white rounded-3xl shadow-sm border border-gray-100 p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold text-gray-800">{r.pet?.name || 'Pet'}</h3>
                      <p className="text-[0.68rem] text-gray-400">
                        {r.createdAt ? new Date(r.createdAt).toLocaleDateString('pt-BR') : 'Data não informada'}
                        {r.appointment?.reason ? ` · ${r.appointment.reason}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openEdit(r)}
                      className="p-2 text-gray-400 hover:text-[#0E5C47] hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                      title="Editar prontuário"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
                      </svg>
                    </button>
                  </div>
                  <div className="space-y-1.5 text-xs">
                    <p><span className="font-bold text-[#0E5C47]">Diagnóstico:</span> {r.diagnosis}</p>
                    {r.observations && <p><span className="font-bold text-gray-600">Observações:</span> {r.observations}</p>}
                    {r.procedures && <p><span className="font-bold text-gray-600">Procedimentos:</span> {r.procedures}</p>}
                  </div>
                </div>
              ))
            )}
          </div>
        </main>
      </div>
          
          {successMessage && (
            <div className="mb-5 flex items-center gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-green-800 shadow-sm">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-green-100">
                <span className="text-xl">✓</span>
              </div>

              <div>
                <p className="font-semibold">Registro realizado!</p>
                <p className="text-sm">{successMessage}</p>
              </div>

              <button
                type="button"
                onClick={() => setSuccessMessage('')}
                className="ml-auto text-green-700 hover:text-green-900"
                aria-label="Fechar notificação"
              >
                ✕
              </button>
            </div>
          )}
          
      {/* MODAL NOVO PRONTUÁRIO */}
      {isCreateOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreate}
            className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-gray-100 space-y-5 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <h3 className="text-base font-bold text-gray-800">Registrar Prontuário</h3>
              <button type="button" onClick={() => setIsCreateOpen(false)} className="text-gray-400 hover:text-gray-600 cursor-pointer">✕</button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Consulta (obrigatório: prontuário nasce de uma consulta) *</label>
                <select
                  value={fAppointmentId}
                  onChange={(e) => {
                    const selectedId = e.target.value;
                    setFAppointmentId(selectedId);
                    const appt = appointments.find((a) => String(a.id) === selectedId);
                    const resolvedPetId = appt?.pet?.id ?? appt?.petId;
                    setFPetId(resolvedPetId ? String(resolvedPetId) : '');
                  }}
                  required
                  className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs bg-white focus:outline-none focus:border-[#0E5C47]"
                >
                  <option value="">Selecione a consulta...</option>
                  {appointments.map((a) => (
                    <option key={a.id} value={a.id}>
                      {new Date(a.scheduledAt).toLocaleString('pt-BR')} — {a.pet?.name || a.petId}
                      {a.reason ? ` (${a.reason})` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Diagnóstico *</label>
                <input type="text" value={fDiagnosis} onChange={(e) => setFDiagnosis(e.target.value)} required placeholder="Ex: Otite bilateral" className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:border-[#0E5C47]" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Observações</label>
                <textarea value={fObservations} onChange={(e) => setFObservations(e.target.value)} rows={2} className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:border-[#0E5C47]" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Procedimentos realizados</label>
                <textarea value={fProcedures} onChange={(e) => setFProcedures(e.target.value)} rows={2} placeholder="Ex: limpeza de ouvido, aplicação de medicamento..." className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:border-[#0E5C47]" />
              </div>
            </div>

            <div className="flex gap-3 pt-3 border-t border-gray-100">
              <button type="button" onClick={() => setIsCreateOpen(false)} className="flex-1 py-2.5 border border-gray-200 rounded-xl text-xs font-bold text-gray-700 hover:bg-gray-50 cursor-pointer">Cancelar</button>
              <button type="submit" disabled={isLoading} className="flex-1 py-2.5 bg-[#0E5C47] hover:bg-[#0B4A39] text-white rounded-xl text-xs font-bold transition-colors cursor-pointer">
                {isLoading ? 'Salvando...' : 'Registrar Prontuário'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL EDITAR PRONTUÁRIO */}
      {editing && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEdit}
            className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-gray-100 space-y-5 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <h3 className="text-base font-bold text-gray-800">Editar Prontuário {editing.pet?.name ? `— ${editing.pet.name}` : ''}</h3>
              <button type="button" onClick={() => setEditing(null)} className="text-gray-400 hover:text-gray-600 cursor-pointer">✕</button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Diagnóstico *</label>
                <input type="text" value={eDiagnosis} onChange={(e) => setEDiagnosis(e.target.value)} required className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:border-[#0E5C47]" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Observações</label>
                <textarea value={eObservations} onChange={(e) => setEObservations(e.target.value)} rows={2} className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:border-[#0E5C47]" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Procedimentos</label>
                <textarea value={eProcedures} onChange={(e) => setEProcedures(e.target.value)} rows={2} className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:border-[#0E5C47]" />
              </div>
            </div>

            <div className="flex gap-3 pt-3 border-t border-gray-100">
              <button type="button" onClick={() => setEditing(null)} className="flex-1 py-2.5 border border-gray-200 rounded-xl text-xs font-bold text-gray-700 hover:bg-gray-50 cursor-pointer">Cancelar</button>
              <button type="submit" disabled={isLoading} className="flex-1 py-2.5 bg-[#0E5C47] hover:bg-[#0B4A39] text-white rounded-xl text-xs font-bold transition-colors cursor-pointer">
                {isLoading ? 'Salvando...' : 'Salvar Alterações'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}