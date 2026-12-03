import { useState, useEffect, useCallback } from 'react';
import Sidebar from './Sidebar';
import { apiGet, apiPost, apiPatch, asArray } from './api';
import './index.css';

interface Payment {
  id?: string;
  amount: number;
  description?: string;
  status?: string;
  createdAt?: string;
  appointmentId?: string;
  appointment?: { id?: string; scheduledAt?: string; petId?: string; pet?: { name?: string } };
}

interface PaymentsPageProps {
  onNavigate: (page: string) => void;
}

const fmtMoney = (v?: number) =>
  typeof v === 'number' ? v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '—';

const statusLabel = (status?: string) => {
  const s = (status || 'PENDING').toUpperCase();
  if (s === 'PAID' || s === 'PAGO' || s === 'CONFIRMED' || s === 'CONFIRMADO') return 'Pago';
  if (s === 'CANCELED' || s === 'CANCELADO') return 'Cancelado';
  return 'Pendente';
};

const statusBadge = (status?: string) => {
  const s = (status || 'PENDING').toUpperCase();
  if (s === 'PAID' || s === 'PAGO' || s === 'CONFIRMED' || s === 'CONFIRMADO') return 'bg-green-100 text-green-700';
  if (s === 'CANCELED' || s === 'CANCELADO') return 'bg-red-100 text-red-600';
  return 'bg-amber-100 text-amber-700';
};

export default function PaymentsPage({ onNavigate }: PaymentsPageProps) {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [pets, setPets] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [itemToCancel, setItemToCancel] = useState<Payment | null>(null);

  // Form de novo pagamento
  const [fAppointmentId, setFAppointmentId] = useState('');
  const [fAmount, setFAmount] = useState('');
  const [fDescription, setFDescription] = useState('');

  const handleUnauthorized = useCallback(() => onNavigate('login'), [onNavigate]);

  const loadPayments = async () => {
    setIsLoading(true);
    setError('');
    try {
      const [paymentsData, appointmentsData, petsData] = await Promise.all([
        apiGet('/payments', handleUnauthorized),
        apiGet('/appointments', handleUnauthorized).catch(() => []),
        apiGet('/pets', handleUnauthorized).catch(() => []),
      ]);
      setPayments(asArray<Payment>(paymentsData, 'payments', 'data'));
      setAppointments(asArray(appointmentsData, 'appointments', 'data'));
      setPets(asArray(petsData, 'pets', 'data'));
    } catch (e: any) {
      setError(e?.message || 'Erro ao carregar pagamentos.');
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
    loadPayments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const totalPaid = payments
    .filter((p) => statusLabel(p.status) === 'Pago')
    .reduce((acc, p) => acc + (p.amount || 0), 0);

  const resolvePetName = (p: Payment) => {
    if (p.appointment?.pet?.name) return p.appointment.pet.name;
    const apptId = p.appointment?.id || p.appointmentId;
    const appt = appointments.find((a) => String(a.id) === String(apptId));
    if (appt?.pet?.name) return appt.pet.name;
    const petId = appt?.petId || p.appointment?.petId;
    const pet = pets.find((x) => String(x.id) === String(petId));
    return pet?.name || '—';
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fAppointmentId || !fAmount) return;
    setIsLoading(true);
    try {
      await apiPost(
        `/appointments/${fAppointmentId}/payments`,
        { amount: Number(fAmount.replace(',', '.')), description: fDescription },
        handleUnauthorized,
      );
      setIsCreateOpen(false);
      setFAppointmentId('');
      setFAmount('');
      setFDescription('');
      await loadPayments();
      alert('Pagamento registrado com sucesso!');
    } catch (err: any) {
      alert(err?.message || 'Erro ao registrar pagamento.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancelConfirm = async () => {
    if (!itemToCancel?.id) return;
    setIsLoading(true);
    try {
      await apiPatch(`/payments/${itemToCancel.id}/cancel`, {}, handleUnauthorized);
      setItemToCancel(null);
      await loadPayments();
      alert('Pagamento cancelado.');
    } catch (err: any) {
      alert(err?.message || 'Erro ao cancelar pagamento.');
    } finally {
      setIsLoading(false);
    }
  };

  const filtered = payments.filter((p) => {
    const term = searchTerm.toLowerCase();
    const petName = resolvePetName(p);
    return (
      petName.toLowerCase().includes(term) ||
      (p.description || '').toLowerCase().includes(term) ||
      fmtMoney(p.amount).includes(term) ||
      statusLabel(p.status).toLowerCase().includes(term)
    );
  });

  return (
    <div className="flex h-screen bg-[#F4F6F5] font-sans text-gray-700 overflow-hidden">
      <Sidebar activePage="financeiro" onNavigate={onNavigate} />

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
              placeholder="Buscar por pet, descrição ou valor..."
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
              <h1 className="text-2xl font-bold text-[#1F2937]">Financeiro</h1>
              <p className="text-xs text-gray-500 mt-0.5">Pagamentos vinculados às consultas realizadas.</p>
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
              Novo Pagamento
            </button>
          </div>

          {/* Card de resumo */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-5">
              <p className="text-[0.68rem] font-bold text-gray-400 uppercase tracking-wider">Total recebido</p>
              <p className="text-xl font-bold text-[#0E5C47] mt-1">{fmtMoney(totalPaid)}</p>
            </div>
            <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-5">
              <p className="text-[0.68rem] font-bold text-gray-400 uppercase tracking-wider">Pagamentos registrados</p>
              <p className="text-xl font-bold text-gray-800 mt-1">{payments.length}</p>
            </div>
            <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-5">
              <p className="text-[0.68rem] font-bold text-gray-400 uppercase tracking-wider">Cancelados</p>
              <p className="text-xl font-bold text-red-500 mt-1">
                {payments.filter((p) => statusLabel(p.status) === 'Cancelado').length}
              </p>
            </div>
          </div>

          {error && <div className="p-3 bg-red-50 text-red-600 rounded-xl text-xs">{error}</div>}

          <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
            {isLoading ? (
              <div className="p-12 text-center text-xs text-gray-400">Carregando pagamentos...</div>
            ) : filtered.length === 0 ? (
              <div className="p-12 text-center text-xs text-gray-400">Nenhum pagamento encontrado.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-100 text-[0.7rem] uppercase tracking-wider text-gray-400">
                      <th className="py-3.5 px-6 font-bold">Pet</th>
                      <th className="py-3.5 px-6 font-bold">Descrição</th>
                      <th className="py-3.5 px-6 font-bold">Valor</th>
                      <th className="py-3.5 px-6 font-bold">Status</th>
                      <th className="py-3.5 px-6 font-bold">Data</th>
                      <th className="py-3.5 px-6 font-bold text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-xs text-gray-700">
                    {filtered.map((p) => {
                      const canceled = statusLabel(p.status) === 'Cancelado';
                      return (
                        <tr key={p.id} className="hover:bg-gray-50/60 transition-colors">
                          <td className="py-4 px-6 font-bold text-gray-800">{resolvePetName(p)}</td>
                          <td className="py-4 px-6">{p.description || '—'}</td>
                          <td className="py-4 px-6 font-bold text-[#0E5C47]">{fmtMoney(p.amount)}</td>
                          <td className="py-4 px-6">
                            <span className={`inline-block font-semibold px-2.5 py-1 rounded-lg text-xs ${statusBadge(p.status)}`}>
                              {statusLabel(p.status)}
                            </span>
                          </td>
                          <td className="py-4 px-6">
                            {p.createdAt ? new Date(p.createdAt).toLocaleDateString('pt-BR') : '—'}
                          </td>
                          <td className="py-4 px-6 text-right">
                            {!canceled && (
                              <button
                                type="button"
                                onClick={() => setItemToCancel(p)}
                                className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                                title="Cancelar pagamento"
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

      {/* MODAL NOVO PAGAMENTO */}
      {isCreateOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreate}
            className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-gray-100 space-y-5 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <h3 className="text-base font-bold text-gray-800">Registrar Novo Pagamento</h3>
              <button type="button" onClick={() => setIsCreateOpen(false)} className="text-gray-400 hover:text-gray-600 cursor-pointer">✕</button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Consulta (pagamento vinculado a consulta) *</label>
                <select value={fAppointmentId} onChange={(e) => setFAppointmentId(e.target.value)} required className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs bg-white focus:outline-none focus:border-[#0E5C47]">
                  <option value="">Selecione a consulta...</option>
                  {appointments.map((a) => (
                    <option key={a.id} value={a.id}>
                      {new Date(a.scheduledAt).toLocaleString('pt-BR')} — {a.pet?.name || a.petId}
                      {a.reason ? ` (${a.reason})` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Valor (R$) *</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={fAmount}
                    onChange={(e) => setFAmount(e.target.value)}
                    required
                    placeholder="Ex: 150,00"
                    className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:border-[#0E5C47]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Descrição</label>
                  <input type="text" value={fDescription} onChange={(e) => setFDescription(e.target.value)} placeholder="Ex: Consulta + vacina" className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:border-[#0E5C47]" />
                </div>
              </div>
            </div>

            <div className="flex gap-3 pt-3 border-t border-gray-100">
              <button type="button" onClick={() => setIsCreateOpen(false)} className="flex-1 py-2.5 border border-gray-200 rounded-xl text-xs font-bold text-gray-700 hover:bg-gray-50 cursor-pointer">Cancelar</button>
              <button type="submit" disabled={isLoading} className="flex-1 py-2.5 bg-[#0E5C47] hover:bg-[#0B4A39] text-white rounded-xl text-xs font-bold transition-colors cursor-pointer">
                {isLoading ? 'Salvando...' : 'Registrar Pagamento'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL CANCELAR PAGAMENTO */}
      {itemToCancel && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-gray-100 text-center space-y-4">
            <h3 className="text-base font-bold text-gray-800">Cancelar pagamento?</h3>
            <p className="text-xs text-gray-500">
              O pagamento de {fmtMoney(itemToCancel.amount)} será cancelado.
            </p>
            <div className="flex gap-3">
              <button type="button" onClick={() => setItemToCancel(null)} className="flex-1 py-2 border rounded-xl text-xs cursor-pointer">Voltar</button>
              <button type="button" onClick={handleCancelConfirm} disabled={isLoading} className="flex-1 py-2 bg-red-600 text-white rounded-xl text-xs font-bold cursor-pointer">Confirmar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}