import { useState, useEffect, useCallback } from 'react';
import Sidebar from './Sidebar';
import { apiGet, apiPost, apiPatch, asArray } from './api';
import './index.css';

interface Appointment {
  id?: string;
  scheduledAt: string;
  petId: string;
  veterinarianId: string;
  reason?: string;
  status?: string;
  pet?: { name?: string; species?: string; guardianId?: string };
  veterinarian?: { name?: string; crmv?: string; specialty?: string };
}

interface AppointmentsPageProps {
  onNavigate: (page: string) => void;
}

const generateHalfHourSlots = (start = '07:00', end = '20:00'): string[] => {
  const [startH, startM] = start.split(':').map(Number);
  const [endH, endM] = end.split(':').map(Number);
  const startTotal = startH * 60 + startM;
  const endTotal = endH * 60 + endM;
  const slots: string[] = [];

  for (let total = startTotal; total <= endTotal; total += 30) {
    const h = String(Math.floor(total / 60)).padStart(2, '0');
    const m = String(total % 60).padStart(2, '0');
    slots.push(`${h}:${m}`);
  }

  return slots;
};

const TIME_SLOTS = generateHalfHourSlots('07:00', '20:00');

const fmtDateTime = (iso?: string) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
};

const statusBadge = (status?: string) => {
  const s = (status || 'PENDING').toUpperCase();
  if (s === 'CONFIRMED' || s === 'CONFIRMADA') return 'bg-green-100 text-green-700';
  if (s === 'CANCELED' || s === 'CANCELADA') return 'bg-red-100 text-red-600';
  if (s === 'COMPLETED' || s === 'CONCLUIDA') return 'bg-blue-100 text-blue-700';
  return 'bg-amber-100 text-amber-700';
};

const statusLabel = (status?: string) => {
  const s = (status || 'PENDING').toUpperCase();
  if (s === 'CONFIRMED' || s === 'CONFIRMADA') return 'Confirmada';
  if (s === 'CANCELED' || s === 'CANCELADA') return 'Cancelada';
  if (s === 'COMPLETED' || s === 'CONCLUIDA') return 'Concluída';
  return 'Pendente';
};

export default function AppointmentsPage({ onNavigate }: AppointmentsPageProps) {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [pets, setPets] = useState<any[]>([]);
  const [guardians, setGuardians] = useState<any[]>([]);
  const [inactiveGuardianIds, setInactiveGuardianIds] = useState<string[]>([]);
  const [vets, setVets] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [itemToCancel, setItemToCancel] = useState<Appointment | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [error, setError] = useState('');

  // Form de nova consulta
  const [fPetId, setFPetId] = useState('');
  const [fVetId, setFVetId] = useState('');
  const [fDate, setFDate] = useState('');
  const [fTime, setFTime] = useState('');
  const [fReason, setFReason] = useState('');

  const handleUnauthorized = useCallback(() => onNavigate('login'), [onNavigate]);

  const readInactiveIdsFromStorage = (): string[] => {
    try {
      const parsed = JSON.parse(localStorage.getItem('inactive_guardians') || '[]');
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  };

  const loadData = async () => {
    setIsLoading(true);
    setError('');
    try {
      const localInactive = readInactiveIdsFromStorage();
      setInactiveGuardianIds(localInactive);

      const [appointmentsData, petsData, vetsData, guardiansData] = await Promise.all([
        apiGet('/appointments', handleUnauthorized).catch(() => []),
        apiGet('/pets', handleUnauthorized).catch(() => []),
        apiGet('/veterinarians', handleUnauthorized).catch(() => []),
        apiGet('/guardians', handleUnauthorized).catch(() => []),
      ]);

      const rawGuardians = asArray<any>(guardiansData, 'guardians', 'data');
      setGuardians(rawGuardians);

      const apiInactiveIds = rawGuardians
        .filter(
          (g) =>
            g?.active === false ||
            String(g?.status || '').trim().toUpperCase() === 'INACTIVE' ||
            String(g?.status || '').trim().toUpperCase() === 'INATIVO',
        )
        .map((g) => String(g.id));

      const mergedInactive = Array.from(new Set([...localInactive, ...apiInactiveIds]));
      setInactiveGuardianIds(mergedInactive);

      const guardianPetMap = new Map<string, string>();
      rawGuardians.forEach((g) => {
        const gid = String(g.id);
        const embedded = Array.isArray(g.pets) ? g.pets : g.pet ? [g.pet] : [];
        embedded.forEach((p: any) => {
          if (p?.id) guardianPetMap.set(String(p.id), gid);
        });
      });

      const rawPets = asArray<any>(petsData, 'pets', 'data').map((p) => ({
        ...p,
        guardianId: String(p.guardianId || p.guardian?.id || guardianPetMap.get(String(p.id)) || ''),
      }));

      setAppointments(asArray<Appointment>(appointmentsData, 'appointments', 'data'));
      setPets(rawPets);
      setVets(asArray(vetsData, 'veterinarians', 'data'));
    } catch (e: any) {
      setError(e?.message || 'Erro ao carregar agenda.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isPetFromInactiveGuardian = (petId: string): boolean => {
    if (!petId) return false;
    const pet = pets.find((x) => String(x.id) === String(petId));
    const gid = String(pet?.guardianId || pet?.guardian?.id || '');
    if (!gid) return false;
    return inactiveGuardianIds.includes(gid);
  };

  const getGuardianNameOfPet = (petId: string): string => {
    const pet = pets.find((x) => String(x.id) === String(petId));
    const gid = String(pet?.guardianId || pet?.guardian?.id || '');
    const g = guardians.find((x) => String(x.id) === gid);
    return g?.name || 'Tutor';
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fPetId || !fVetId || !fDate || !fTime) return;

    if (isPetFromInactiveGuardian(fPetId)) {
      alert(
        `Não é possível agendar consulta para este pet porque o tutor (${getGuardianNameOfPet(fPetId)}) está inativo.`,
      );
      return;
    }

    setIsLoading(true);
    try {
      await apiPost(
        '/appointments',
        {
          scheduledAt: new Date(`${fDate}T${fTime}:00`).toISOString(),
          petId: fPetId,
          veterinarianId: fVetId,
          reason: fReason,
        },
        handleUnauthorized,
      );
      setIsCreateOpen(false);
      setFPetId('');
      setFVetId('');
      setFDate('');
      setFTime('');
      setFReason('');
      await loadData();
      alert('Consulta agendada com sucesso!');
    } catch (err: any) {
      alert(err?.message || 'Erro ao agendar consulta.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancelConfirm = async () => {
    if (!itemToCancel) return;
    setIsLoading(true);
    try {
      await apiPatch(
        `/appointments/${itemToCancel.id}/cancel`,
        { cancellationReason: cancelReason },
        handleUnauthorized,
      );
      setItemToCancel(null);
      setCancelReason('');
      await loadData();
      alert('Consulta cancelada.');
    } catch (err: any) {
      alert(err?.message || 'Erro ao cancelar consulta.');
    } finally {
      setIsLoading(false);
    }
  };

  const filtered = appointments.filter((a) => {
    const term = searchTerm.toLowerCase();
    const petName = a.pet?.name || '';
    const vetName = a.veterinarian?.name || '';
    return (
      petName.toLowerCase().includes(term) ||
      vetName.toLowerCase().includes(term) ||
      (a.reason || '').toLowerCase().includes(term) ||
      fmtDateTime(a.scheduledAt).includes(term)
    );
  });

  const labelOfPet = (id: string) => {
    const p = pets.find((x) => String(x.id) === String(id));
    return p ? `${p.name}${p.species ? ` (${p.species})` : ''}` : id;
  };
  const labelOfVet = (id: string) => {
    const v = vets.find((x) => String(x.id) === String(id));
    return v ? v.name : id;
  };

  return (
    <div className="flex h-screen bg-[#F4F6F5] font-sans text-gray-700 overflow-hidden">
      <Sidebar activePage="agenda" onNavigate={onNavigate} />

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
              placeholder="Buscar por pet, veterinário, data ou motivo..."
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
              <h1 className="text-2xl font-bold text-[#1F2937]">Agenda de Consultas</h1>
              <p className="text-xs text-gray-500 mt-0.5">Marque, acompanhe e cancele consultas da clínica.</p>
            </div>
            <button
              type="button"
              onClick={() => {
                loadData();
                setIsCreateOpen(true);
              }}
              className="px-4 py-2.5 bg-[#0E5C47] hover:bg-[#0B4A39] text-white rounded-xl text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              Nova Consulta
            </button>
          </div>

          {error && <div className="p-3 bg-red-50 text-red-600 rounded-xl text-xs">{error}</div>}

          <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
            {isLoading ? (
              <div className="p-12 text-center text-xs text-gray-400">Carregando agenda...</div>
            ) : filtered.length === 0 ? (
              <div className="p-12 text-center text-xs text-gray-400">Nenhuma consulta encontrada.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-100 text-[0.7rem] uppercase tracking-wider text-gray-400">
                      <th className="py-3.5 px-6 font-bold">Data / Hora</th>
                      <th className="py-3.5 px-6 font-bold">Pet</th>
                      <th className="py-3.5 px-6 font-bold">Veterinário</th>
                      <th className="py-3.5 px-6 font-bold">Motivo</th>
                      <th className="py-3.5 px-6 font-bold">Status</th>
                      <th className="py-3.5 px-6 font-bold text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-xs text-gray-700">
                    {filtered.map((a) => {
                      const canceled = statusLabel(a.status) === 'Cancelada';
                      return (
                        <tr key={a.id} className="hover:bg-gray-50/60 transition-colors">
                          <td className="py-4 px-6 font-bold text-gray-800">{fmtDateTime(a.scheduledAt)}</td>
                          <td className="py-4 px-6">{a.pet?.name || labelOfPet(a.petId)}</td>
                          <td className="py-4 px-6">{a.veterinarian?.name || labelOfVet(a.veterinarianId)}</td>
                          <td className="py-4 px-6 text-gray-500">{a.reason || '—'}</td>
                          <td className="py-4 px-6">
                            <span className={`inline-block font-semibold px-2.5 py-1 rounded-lg text-xs ${statusBadge(a.status)}`}>
                              {statusLabel(a.status)}
                            </span>
                          </td>
                          <td className="py-4 px-6 text-right">
                            {!canceled && (
                              <button
                                type="button"
                                onClick={() => setItemToCancel(a)}
                                className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                                title="Cancelar consulta"
                              >
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                  <circle cx="12" cy="12" r="10" />
                                  <line x1="15" y1="9" x2="9" y2="15" />
                                  <line x1="9" y1="9" x2="15" y2="15" />
                                </svg>
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* MODAL NOVA CONSULTA */}
      {isCreateOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreate}
            className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-gray-100 space-y-5 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <h3 className="text-base font-bold text-gray-800">Agendar Nova Consulta</h3>
              <button type="button" onClick={() => setIsCreateOpen(false)} className="text-gray-400 hover:text-gray-600 cursor-pointer">✕</button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Pet *</label>
                <select
                  value={fPetId}
                  onChange={(e) => setFPetId(e.target.value)}
                  required
                  className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs bg-white focus:outline-none focus:border-[#0E5C47]"
                >
                  <option value="">Selecione o pet...</option>
                  {pets
                    .filter((p) => !isPetFromInactiveGuardian(String(p.id)))
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                        {p.species ? ` — ${p.species}` : ''}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Veterinário *</label>
                <select value={fVetId} onChange={(e) => setFVetId(e.target.value)} required className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs bg-white focus:outline-none focus:border-[#0E5C47]">
                  <option value="">Selecione o veterinário...</option>
                  {vets.map((v) => (
                    <option key={v.id} value={v.id}>{v.name}{v.crmv ? ` — ${v.crmv}` : ''}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Data *</label>
                  <input type="date" value={fDate} onChange={(e) => setFDate(e.target.value)} required className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:border-[#0E5C47]" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Hora *</label>
                  <select
                    value={fTime}
                    onChange={(e) => setFTime(e.target.value)}
                    required
                    className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs bg-white focus:outline-none focus:border-[#0E5C47]"
                  >
                    <option value="">Selecione o horário...</option>
                    {TIME_SLOTS.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Motivo da Consulta</label>
                <textarea value={fReason} onChange={(e) => setFReason(e.target.value)} rows={3} placeholder="Ex: vacinação anual, check-up..." className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:border-[#0E5C47]" />
              </div>
            </div>

            <div className="flex gap-3 pt-3 border-t border-gray-100">
              <button type="button" onClick={() => setIsCreateOpen(false)} className="flex-1 py-2.5 border border-gray-200 rounded-xl text-xs font-bold text-gray-700 hover:bg-gray-50 cursor-pointer">Cancelar</button>
              <button
                type="submit"
                disabled={isLoading}
                className="flex-1 py-2.5 bg-[#0E5C47] hover:bg-[#0B4A39] disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                {isLoading ? 'Agendando...' : 'Agendar Consulta'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL CANCELAR */}
      {itemToCancel && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCancelConfirm}
            className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-gray-100 text-center space-y-4"
          >
            <h3 className="text-base font-bold text-gray-800">Cancelar consulta?</h3>
            <p className="text-xs text-gray-500">
              A consulta de {fmtDateTime(itemToCancel.scheduledAt)} será cancelada.
            </p>
            <textarea
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              rows={2}
              placeholder="Motivo do cancelamento (opcional)"
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#0E5C47]"
            />
            <div className="flex gap-3">
              <button type="button" onClick={() => setItemToCancel(null)} className="flex-1 py-2 border rounded-xl text-xs cursor-pointer">Voltar</button>
              <button type="submit" disabled={isLoading} className="flex-1 py-2 bg-red-600 text-white rounded-xl text-xs font-bold cursor-pointer">Confirmar</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}