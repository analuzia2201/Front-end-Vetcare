import { useState, useEffect, useCallback } from 'react';
import Sidebar from './Sidebar';
import { apiGet, apiPost, apiPatch, asArray } from './api';
import './index.css';

interface Vaccination {
  id?: string;
  petId?: string;
  vaccineName: string;
  batch?: string;
  appliedAt?: string;
  nextDoseAt?: string;
  notes?: string;
  pet?: { id?: string; name?: string; species?: string };
}

interface VaccinationsPageProps {
  onNavigate: (page: string) => void;
}

const fmtDate = (iso?: string) => {
  if (!iso) return '—';
  const d = new Date(iso);
  return isNaN(d.getTime()) ? iso : d.toLocaleDateString('pt-BR');
};

export default function VaccinationsPage({ onNavigate }: VaccinationsPageProps) {
  const [vaccinations, setVaccinations] = useState<Vaccination[]>([]);
  const [pets, setPets] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Vaccination | null>(null);

  // Form de criação
  const [fPetId, setFPetId] = useState('');
  const [fVaccineName, setFVaccineName] = useState('');
  const [fBatch, setFBatch] = useState('');
  const [fAppliedAt, setFAppliedAt] = useState('');
  const [fNextDoseAt, setFNextDoseAt] = useState('');
  const [fNotes, setFNotes] = useState('');

  // Form de edição
  const [eVaccineName, setEVaccineName] = useState('');
  const [eBatch, setEBatch] = useState('');
  const [eAppliedAt, setEAppliedAt] = useState('');
  const [eNextDoseAt, setENextDoseAt] = useState('');
  const [eNotes, setENotes] = useState('');

  const handleUnauthorized = useCallback(() => onNavigate('login'), [onNavigate]);

  const loadVaccinations = async () => {
    setIsLoading(true);
    setError('');
    try {
      let petsData: any[] = [];
      try {
        petsData = asArray(await apiGet('/pets', handleUnauthorized), 'pets', 'data');
      } catch {
        /* segue sem pets */
      }
      setPets(petsData);
      const lists = await Promise.all(
        petsData.map((p) => apiGet(`/pets/${p.id}/vaccinations`, handleUnauthorized).catch(() => [])),
      );
      setVaccinations(lists.flatMap((r) => asArray<Vaccination>(r, 'vaccinations', 'data')));
    } catch (e: any) {
      setError(e?.message || 'Erro ao carregar vacinas.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadVaccinations();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resolvePetName = (v: Vaccination) => {
    if (v.pet?.name) return v.pet.name;
    const pid = v.pet?.id || v.petId;
    const found = pets.find((x) => String(x.id) === String(pid));
    return found?.name || '—';
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fPetId || !fVaccineName) return;
    setIsLoading(true);
    try {
      await apiPost(
        `/pets/${fPetId}/vaccinations`,
        {
          vaccineName: fVaccineName,
          batch: fBatch || undefined,
          appliedAt: fAppliedAt || undefined,
          nextDoseAt: fNextDoseAt || undefined,
          notes: fNotes || undefined,
        },
        handleUnauthorized,
      );
      setIsCreateOpen(false);
      setFPetId('');
      setFVaccineName('');
      setFBatch('');
      setFAppliedAt('');
      setFNextDoseAt('');
      setFNotes('');
      await loadVaccinations();
      setSuccessMessage('Vacina registrada com sucesso!');
    } catch (err: any) {
      alert(err?.message || 'Erro ao registrar vacina.');
    } finally {
      setIsLoading(false);
    }
  };

  const openEdit = (v: Vaccination) => {
    setEditing(v);
    setEVaccineName(v.vaccineName || '');
    setEBatch(v.batch || '');
    setEAppliedAt(v.appliedAt ? v.appliedAt.slice(0, 10) : '');
    setENextDoseAt(v.nextDoseAt ? v.nextDoseAt.slice(0, 10) : '');
    setENotes(v.notes || '');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing?.id) return;
    setIsLoading(true);
    try {
      await apiPatch(
        `/vaccinations/${editing.id}`,
        {
          vaccineName: eVaccineName,
          batch: eBatch || undefined,
          appliedAt: eAppliedAt || undefined,
          nextDoseAt: eNextDoseAt || undefined,
          notes: eNotes || undefined,
        },
        handleUnauthorized,
      );
      setEditing(null);
      await loadVaccinations();
      alert('Vacina atualizada!');
    } catch (err: any) {
      alert(err?.message || 'Erro ao atualizar vacina.');
    } finally {
      setIsLoading(false);
    }
  };

  const filtered = vaccinations.filter((v) => {
    const term = searchTerm.toLowerCase();
    const petName = resolvePetName(v);
    return (
      petName.toLowerCase().includes(term) ||
      v.vaccineName.toLowerCase().includes(term) ||
      (v.batch || '').toLowerCase().includes(term)
    );
  });

  return (
    <div className="flex h-screen bg-[#F4F6F5] font-sans text-gray-700 overflow-hidden">
      <Sidebar activePage="vacinas" onNavigate={onNavigate} />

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
              placeholder="Buscar por pet, vacina ou lote..."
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
              <h1 className="text-2xl font-bold text-[#1F2937]">Vacinas e Aplicações</h1>
              <p className="text-xs text-gray-500 mt-0.5">Cartão de vacinas consolidado de todos os pacientes.</p>
            </div>
            <button
              type="button"
              onClick={() => setIsCreateOpen(true)}
              className="px-4 py-2.5 bg-[#0E5C47] hover:bg-[#0B4A39] text-white rounded-xl text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              Nova Vacina
            </button>
          </div>

          {error && <div className="p-3 bg-red-50 text-red-600 rounded-xl text-xs">{error}</div>}
          {successMessage && (
            <div className="flex items-center gap-3 p-4 bg-green-50 border border-green-200 text-green-800 rounded-xl text-sm">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M5 12l4 4L19 6" />
              </svg>

              <span>{successMessage}</span>

              <button type="button" onClick={() => setSuccessMessage('')} className="ml-auto font-bold">
                ✕
              </button>
            </div>
          )}

          <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
            {isLoading ? (
              <div className="p-12 text-center text-xs text-gray-400">Carregando vacinas...</div>
            ) : filtered.length === 0 ? (
              <div className="p-12 text-center text-xs text-gray-400">Nenhuma vacina encontrada.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-100 text-[0.7rem] uppercase tracking-wider text-gray-400">
                      <th className="py-3.5 px-6 font-bold">Pet</th>
                      <th className="py-3.5 px-6 font-bold">Vacina</th>
                      <th className="py-3.5 px-6 font-bold">Lote</th>
                      <th className="py-3.5 px-6 font-bold">Aplicada em</th>
                      <th className="py-3.5 px-6 font-bold">Próxima dose</th>
                      <th className="py-3.5 px-6 font-bold">Observações</th>
                      <th className="py-3.5 px-6 font-bold text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-xs text-gray-700">
                    {filtered.map((v) => (
                      <tr key={v.id} className="hover:bg-gray-50/60 transition-colors">
                        <td className="py-4 px-6 font-bold text-gray-800">{resolvePetName(v)}</td>
                        <td className="py-4 px-6">
                          <span className="bg-[#E8F5F1] text-[#0E5C47] font-semibold px-2.5 py-1 rounded-lg text-xs">{v.vaccineName}</span>
                        </td>
                        <td className="py-4 px-6">{v.batch || '—'}</td>
                        <td className="py-4 px-6">{fmtDate(v.appliedAt)}</td>
                        <td className="py-4 px-6">{fmtDate(v.nextDoseAt)}</td>
                        <td className="py-4 px-6 text-gray-500 max-w-48 truncate">{v.notes || '—'}</td>
                        <td className="py-4 px-6 text-right">
                          <button
                            type="button"
                            onClick={() => openEdit(v)}
                            className="p-2 text-gray-400 hover:text-[#0E5C47] hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                            title="Editar vacina"
                          >
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
                            </svg>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* MODAL NOVA VACINA */}
      {isCreateOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreate}
            className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-gray-100 space-y-5 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <h3 className="text-base font-bold text-gray-800">Registrar Nova Vacina</h3>
              <button type="button" onClick={() => setIsCreateOpen(false)} className="text-gray-400 hover:text-gray-600 cursor-pointer">✕</button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Pet *</label>
                <select value={fPetId} onChange={(e) => setFPetId(e.target.value)} required className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs bg-white focus:outline-none focus:border-[#0E5C47]">
                  <option value="">Selecione o pet...</option>
                  {pets.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}{p.species ? ` — ${p.species}` : ''}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Nome da Vacina *</label>
                <input type="text" value={fVaccineName} onChange={(e) => setFVaccineName(e.target.value)} required placeholder="Ex: V10 (Polivalente)" className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:border-[#0E5C47]" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Lote</label>
                  <input type="text" value={fBatch} onChange={(e) => setFBatch(e.target.value)} placeholder="Ex: Lote 2026-A" className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:border-[#0E5C47]" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Aplicada em</label>
                  <input type="date" value={fAppliedAt} onChange={(e) => setFAppliedAt(e.target.value)} required max={new Date().toISOString().split('T')[0]} className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:border-[#0E5C47]"/>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Próxima dose</label>
                  <input type="date" value={fNextDoseAt} onChange={(e) => setFNextDoseAt(e.target.value)} required min={fAppliedAt || undefined} className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:border-[#0E5C47]"/>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Observações</label>
                  <input type="text" value={fNotes} onChange={(e) => setFNotes(e.target.value)} placeholder="Ex: sem reações" className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:border-[#0E5C47]" />
                </div>
              </div>
            </div>

            <div className="flex gap-3 pt-3 border-t border-gray-100">
              <button type="button" onClick={() => setIsCreateOpen(false)} className="flex-1 py-2.5 border border-gray-200 rounded-xl text-xs font-bold text-gray-700 hover:bg-gray-50 cursor-pointer">Cancelar</button>
              <button type="submit" disabled={isLoading} className="flex-1 py-2.5 bg-[#0E5C47] hover:bg-[#0B4A39] text-white rounded-xl text-xs font-bold transition-colors cursor-pointer">
                {isLoading ? 'Salvando...' : 'Registrar Vacina'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL EDITAR VACINA */}
      {editing && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEdit}
            className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-gray-100 space-y-5 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <h3 className="text-base font-bold text-gray-800">Editar Vacina {editing.pet?.name ? `— ${editing.pet.name}` : ''}</h3>
              <button type="button" onClick={() => setEditing(null)} className="text-gray-400 hover:text-gray-600 cursor-pointer">✕</button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Nome da Vacina *</label>
                <input type="text" value={eVaccineName} onChange={(e) => setEVaccineName(e.target.value)} required className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:border-[#0E5C47]" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Lote</label>
                  <input type="text" value={eBatch} onChange={(e) => setEBatch(e.target.value)} className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:border-[#0E5C47]" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Aplicada em</label>
                  <input type="date" value={eAppliedAt} onChange={(e) => setEAppliedAt(e.target.value)} className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:border-[#0E5C47]" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Próxima dose</label>
                  <input type="date" value={eNextDoseAt} onChange={(e) => setENextDoseAt(e.target.value)} className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:border-[#0E5C47]" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Observações</label>
                  <input type="text" value={eNotes} onChange={(e) => setENotes(e.target.value)} className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:border-[#0E5C47]" />
                </div>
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