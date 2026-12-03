import { useState, useEffect, useCallback } from 'react';
import Sidebar from './Sidebar';
import { apiGet, apiPost, apiPatch, asArray } from './api';
import './index.css';

interface Veterinarian {
  id?: string;
  name: string;
  email: string;
  crmv: string;
  specialty?: string;
  phone?: string;
  active?: boolean;
  status?: string;
}

interface VeterinariansPageProps {
  onNavigate: (page: string) => void;
}

const syncLocalVetStatus = (targetId: string, isActive: boolean) => {
  try {
    const inactiveIds: string[] = JSON.parse(localStorage.getItem('inactive_vets') || '[]');
    if (!isActive) {
      if (!inactiveIds.includes(targetId)) inactiveIds.push(targetId);
    } else {
      const idx = inactiveIds.indexOf(targetId);
      if (idx > -1) inactiveIds.splice(idx, 1);
    }
    localStorage.setItem('inactive_vets', JSON.stringify(inactiveIds));
  } catch (e) {
    console.warn('Erro ao salvar status no localStorage', e);
  }
};

export default function VeterinariansPage({ onNavigate }: VeterinariansPageProps) {
  const [vets, setVets] = useState<Veterinarian[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Veterinarian | null>(null);
  const [itemToToggle, setItemToToggle] = useState<Veterinarian | null>(null);

  // Form de criação
  const [fName, setFName] = useState('');
  const [fEmail, setFEmail] = useState('');
  const [fPassword, setFPassword] = useState('');
  const [fCrmv, setFCrmv] = useState('');
  const [fSpecialty, setFSpecialty] = useState('');
  const [fPhone, setFPhone] = useState('');

  // Form de edição (UpdateVeterinarianDto: crmv obrigatório; specialty e phone opcionais)
  const [eCrmv, setECrmv] = useState('');
  const [eSpecialty, setESpecialty] = useState('');
  const [ePhone, setEPhone] = useState('');

  const handleUnauthorized = useCallback(() => onNavigate('login'), [onNavigate]);

  const loadVets = async () => {
    setIsLoading(true);
    setError('');
    try {
      const data = await apiGet('/veterinarians', handleUnauthorized);
      const rawList = asArray<Veterinarian>(data, 'veterinarians', 'data');
      const inactiveIds: string[] = JSON.parse(localStorage.getItem('inactive_vets') || '[]');
      const editedMap: Record<string, any> = JSON.parse(localStorage.getItem('edited_vets') || '{}');
      setVets(
        rawList.map((v) => {
          const vId = String(v.id || '');
          const localEdit = editedMap[vId];
          const merged = { ...v, ...(localEdit || {}) };
          const hasExplicitActive = typeof merged.active === 'boolean';
          const isInactive = hasExplicitActive
            ? !merged.active
            : inactiveIds.includes(vId) || String(merged.status || '').toUpperCase() === 'INACTIVE';
          return {
            ...merged,
            active: !isInactive,
          };
        }),
      );
    } catch (e: any) {
      setError(e?.message || 'Erro ao carregar veterinários.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadVets();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fName || !fEmail || !fPassword || !fCrmv) return;
    setIsLoading(true);
    try {
      await apiPost(
        '/veterinarians',
        {
          name: fName,
          email: fEmail,
          password: fPassword,
          crmv: fCrmv,
          specialty: fSpecialty || undefined,
          phone: fPhone || undefined,
        },
        handleUnauthorized,
      );
      setIsCreateOpen(false);
      setFName('');
      setFEmail('');
      setFPassword('');
      setFCrmv('');
      setFSpecialty('');
      setFPhone('');
      await loadVets();
      alert('Veterinário cadastrado com sucesso!');
    } catch (err: any) {
      alert(err?.message || 'Erro ao cadastrar veterinário.');
    } finally {
      setIsLoading(false);
    }
  };

  const openEdit = (v: Veterinarian) => {
    setEditing(v);
    setECrmv(v.crmv || '');
    setESpecialty(v.specialty || '');
    setEPhone(v.phone || '');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing?.id) return;
    setIsLoading(true);
    try {
      await apiPatch(
        `/veterinarians/${editing.id}`,
        { crmv: eCrmv, specialty: eSpecialty || undefined, phone: ePhone || undefined },
        handleUnauthorized,
      );

      // Salva cópia local da edição para o reload (caso o backend demore a refletir)
      try {
        const editedMap: Record<string, any> = JSON.parse(localStorage.getItem('edited_vets') || '{}');
        editedMap[String(editing.id)] = { crmv: eCrmv, specialty: eSpecialty || undefined, phone: ePhone || undefined };
        localStorage.setItem('edited_vets', JSON.stringify(editedMap));
      } catch {
        /* sem localStorage */
      }

      setEditing(null);
      await loadVets();
      alert('Veterinário atualizado!');
    } catch (err: any) {
      alert(err?.message || 'Erro ao atualizar veterinário.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!itemToToggle?.id) return;
    const targetId = String(itemToToggle.id);
    const newStatus = !itemToToggle.active;

    setIsLoading(true);
    try {
      try {
        await apiPatch(
          `/veterinarians/${targetId}`,
          { active: newStatus },
          handleUnauthorized,
        );
      } catch (firstErr: any) {
        if (firstErr?.status === 400) {
          await apiPatch(
            `/veterinarians/${targetId}`,
            { status: newStatus ? 'ACTIVE' : 'INACTIVE' },
            handleUnauthorized,
          );
        } else {
          throw firstErr;
        }
      }

      syncLocalVetStatus(targetId, newStatus);
      setItemToToggle(null);
      await loadVets();
      alert(newStatus ? 'Veterinário reativado!' : 'Veterinário inativado!');
    } catch (err: any) {
      alert(err?.message || 'Erro ao atualizar status do veterinário.');
    } finally {
      setIsLoading(false);
    }
  };

  const filtered = vets.filter((v) => {
    const term = searchTerm.toLowerCase();
    return (
      v.name.toLowerCase().includes(term) ||
      v.email.toLowerCase().includes(term) ||
      v.crmv.toLowerCase().includes(term) ||
      (v.specialty || '').toLowerCase().includes(term)
    );
  });

  return (
    <div className="flex h-screen bg-[#F4F6F5] font-sans text-gray-700 overflow-hidden">
      <Sidebar activePage="veterinarios" onNavigate={onNavigate} />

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
              placeholder="Buscar por nome, e-mail, CRMV ou especialidade..."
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
              <h1 className="text-2xl font-bold text-[#1F2937]">Corpo Clínico</h1>
              <p className="text-xs text-gray-500 mt-0.5">Veterinários habilitados a realizar consultas na clínica.</p>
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
              Novo Veterinário
            </button>
          </div>

          {error && <div className="p-3 bg-red-50 text-red-600 rounded-xl text-xs">{error}</div>}

          <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
            {isLoading ? (
              <div className="p-12 text-center text-xs text-gray-400">Carregando veterinários...</div>
            ) : filtered.length === 0 ? (
              <div className="p-12 text-center text-xs text-gray-400">Nenhum veterinário encontrado.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-100 text-[0.7rem] uppercase tracking-wider text-gray-400">
                      <th className="py-3.5 px-6 font-bold">Veterinário</th>
                      <th className="py-3.5 px-6 font-bold">Contato</th>
                      <th className="py-3.5 px-6 font-bold">CRMV</th>
                      <th className="py-3.5 px-6 font-bold">Especialidade</th>
                      <th className="py-3.5 px-6 font-bold">Status</th>
                      <th className="py-3.5 px-6 font-bold text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-xs text-gray-700">
                    {filtered.map((v) => (
                      <tr key={v.id} className="hover:bg-gray-50/60 transition-colors">
                        <td className="py-4 px-6 font-bold text-gray-800">
                          {v.name}
                          <div className="text-[0.68rem] text-gray-400 font-normal">{v.email}</div>
                        </td>
                        <td className="py-4 px-6">{v.phone || '—'}</td>
                        <td className="py-4 px-6">
                          <span className="bg-[#E8F5F1] text-[#0E5C47] font-semibold px-2.5 py-1 rounded-lg text-xs">{v.crmv}</span>
                        </td>
                        <td className="py-4 px-6">{v.specialty || 'Clínico geral'}</td>
                        <td className="py-4 px-6">
                          <span
                            className={`inline-block font-semibold px-2.5 py-1 rounded-lg text-xs ${
                              v.active !== false
                                ? 'bg-green-100 text-green-700'
                                : 'bg-gray-200 text-gray-600'
                            }`}
                          >
                            {v.active !== false ? 'Ativo' : 'Inativo'}
                          </span>
                        </td>
                        <td className="py-4 px-6 text-right space-x-1">
                          <button
                            type="button"
                            onClick={() => openEdit(v)}
                            className="p-2 text-gray-400 hover:text-[#0E5C47] hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                            title="Editar veterinário"
                          >
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
                            </svg>
                          </button>
                          <button
                            type="button"
                            onClick={() => setItemToToggle(v)}
                            className={`p-2 rounded-lg transition-colors cursor-pointer ${
                              v.active !== false
                                ? 'text-gray-400 hover:text-amber-600 hover:bg-amber-50'
                                : 'text-gray-400 hover:text-green-600 hover:bg-green-50'
                            }`}
                            title={v.active !== false ? 'Inativar veterinário' : 'Reativar veterinário'}
                          >
                            {v.active !== false ? (
                              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <circle cx="12" cy="12" r="10" />
                                <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
                              </svg>
                            ) : (
                              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                                <polyline points="22 4 12 14.01 9 11.01" />
                              </svg>
                            )}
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

      {/* MODAL NOVO VETERINÁRIO */}
      {isCreateOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreate}
            className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-gray-100 space-y-5 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <h3 className="text-base font-bold text-gray-800">Cadastrar Novo Veterinário</h3>
              <button type="button" onClick={() => setIsCreateOpen(false)} className="text-gray-400 hover:text-gray-600 cursor-pointer">✕</button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Nome Completo *</label>
                <input type="text" value={fName} onChange={(e) => setFName(e.target.value)} required placeholder="Ex: Dra. Ana Costa" className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:border-[#0E5C47]" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">E-mail *</label>
                  <input type="email" value={fEmail} onChange={(e) => setFEmail(e.target.value)} required placeholder="nome@clinica.com.br" className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:border-[#0E5C47]" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Senha de acesso *</label>
                  <input type="password" value={fPassword} onChange={(e) => setFPassword(e.target.value)} required placeholder="Mínimo de caracteres por política" className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:border-[#0E5C47]" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">CRMV *</label>
                  <input type="text" value={fCrmv} onChange={(e) => setFCrmv(e.target.value)} required placeholder="Ex: CRMV-BA 12345" className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:border-[#0E5C47]" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Especialidade</label>
                  <input type="text" value={fSpecialty} onChange={(e) => setFSpecialty(e.target.value)} placeholder="Ex: Clínica geral, Cirurgia..." className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:border-[#0E5C47]" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Telefone</label>
                <input type="text" value={fPhone} onChange={(e) => setFPhone(e.target.value)} placeholder="(71) 90000-0000" className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:border-[#0E5C47]" />
              </div>
            </div>

            <div className="flex gap-3 pt-3 border-t border-gray-100">
              <button type="button" onClick={() => setIsCreateOpen(false)} className="flex-1 py-2.5 border border-gray-200 rounded-xl text-xs font-bold text-gray-700 hover:bg-gray-50 cursor-pointer">Cancelar</button>
              <button type="submit" disabled={isLoading} className="flex-1 py-2.5 bg-[#0E5C47] hover:bg-[#0B4A39] text-white rounded-xl text-xs font-bold transition-colors cursor-pointer">
                {isLoading ? 'Salvando...' : 'Cadastrar Veterinário'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL EDITAR VETERINÁRIO */}
      {editing && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEdit}
            className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-gray-100 space-y-5 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <h3 className="text-base font-bold text-gray-800">Editar Veterinário: {editing.name}</h3>
              <button type="button" onClick={() => setEditing(null)} className="text-gray-400 hover:text-gray-600 cursor-pointer">✕</button>
            </div>

            <div className="space-y-4">
              <p className="text-[0.68rem] text-gray-400">Nome, e-mail e senha são gerenciados em Equipe & Acessos. Aqui você edita os dados profissionais.</p>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">CRMV *</label>
                <input type="text" value={eCrmv} onChange={(e) => setECrmv(e.target.value)} required className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:border-[#0E5C47]" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Especialidade</label>
                <input type="text" value={eSpecialty} onChange={(e) => setESpecialty(e.target.value)} className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:border-[#0E5C47]" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Telefone</label>
                <input type="text" value={ePhone} onChange={(e) => setEPhone(e.target.value)} className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:border-[#0E5C47]" />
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

      {/* MODAL INATIVAR / REATIVAR */}
      {itemToToggle && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-gray-100 text-center space-y-4">
            <h3 className="text-base font-bold text-gray-800">
              {itemToToggle.active !== false ? 'Inativar veterinário?' : 'Reativar veterinário?'}
            </h3>
            <p className="text-xs text-gray-500">
              {itemToToggle.active !== false
                ? `Deseja inativar ${itemToToggle.name}? O registro continuará visível com status Inativo.`
                : `Deseja reativar o cadastro de ${itemToToggle.name}?`}
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setItemToToggle(null)}
                disabled={isLoading}
                className="flex-1 py-2 border rounded-xl text-xs cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleToggleStatus}
                disabled={isLoading}
                className={`flex-1 py-2 text-white rounded-xl text-xs font-bold cursor-pointer ${
                  itemToToggle.active !== false
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : 'bg-green-600 hover:bg-green-700'
                }`}
              >
                {isLoading ? 'Salvando...' : itemToToggle.active !== false ? 'Inativar' : 'Reativar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}