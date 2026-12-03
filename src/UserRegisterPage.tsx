import { useState, useEffect, useCallback } from 'react';
import Sidebar from './Sidebar';
import { apiGet, apiPost, apiPatch, asArray } from './api';
import './index.css';

// DTOs do backend (swagger): CreateUserDto {name,email,password} / ResponseUserDto {id,name,email,role}
interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  active?: boolean;
}

interface UserRegisterPageProps {
  onNavigate: (page: string) => void;
}

export default function UserRegisterPage({ onNavigate }: UserRegisterPageProps) {
  const [users, setUsers] = useState<User[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  // Estados dos Modais
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [userToToggle, setUserToToggle] = useState<User | null>(null);

  // Estado do Form de Novo Colaborador (CreateUserDto: name, email, password)
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');

  // Estado do Form de Edição (UpdateUserDto: name, email, password)
  const [eName, setEName] = useState('');
  const [eEmail, setEEmail] = useState('');
  const [ePassword, setEPassword] = useState('');

  const handleUnauthorized = useCallback(() => onNavigate('login'), [onNavigate]);

  useEffect(() => {
    fetchUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchUsers = async () => {
    setIsLoading(true);
    setError('');
    try {
      const data = await apiGet('/users', handleUnauthorized);
      const rawList = asArray<any>(data, 'users', 'data');
      const inactiveIds: string[] = JSON.parse(localStorage.getItem('inactive_users') || '[]');
      const editedMap: Record<string, any> = JSON.parse(localStorage.getItem('edited_users') || '{}');
      setUsers(
        rawList.map((item: any, idx: number) => {
          const userId = String(item.id || idx + 1);
          const localEdit = editedMap[userId];
          const isInactive = inactiveIds.includes(userId) || item.active === false || String(item.status).toUpperCase() === 'INACTIVE';
          return {
            id: userId,
            name: localEdit?.name || item.name || 'Sem Nome',
            email: localEdit?.email || item.email || 'Não informado',
            role: item.role || 'USER',
            active: !isInactive,
          };
        }),
      );
    } catch (err: any) {
      setError(err?.message || 'Erro ao listar usuários.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName || !newEmail || !newPassword) return;
    setIsLoading(true);
    try {
      await apiPost(
        '/users',
        { name: newName, email: newEmail, password: newPassword },
        handleUnauthorized,
      );
      alert('Colaborador cadastrado com sucesso!');
      setIsCreateOpen(false);
      setNewName('');
      setNewEmail('');
      setNewPassword('');
      await fetchUsers();
    } catch (err: any) {
      alert(err?.message || 'Erro ao cadastrar colaborador.');
    } finally {
      setIsLoading(false);
    }
  };

  const openEdit = (u: User) => {
    setEditingUser(u);
    setEName(u.name);
    setEEmail(u.email);
    setEPassword('');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setIsLoading(true);
    try {
      const payload: Record<string, string> = { name: eName, email: eEmail };
      if (ePassword) payload.password = ePassword;
      await apiPatch(`/users/${editingUser.id}`, payload, handleUnauthorized);

      // Salva cópia local da edição para o reload (caso o backend demore a refletir)
      try {
        const editedMap: Record<string, any> = JSON.parse(localStorage.getItem('edited_users') || '{}');
        editedMap[editingUser.id] = { name: eName, email: eEmail };
        localStorage.setItem('edited_users', JSON.stringify(editedMap));
      } catch {
        /* sem localStorage */
      }

      alert('Dados do colaborador atualizados com sucesso!');
      setEditingUser(null);
      await fetchUsers();
    } catch (err: any) {
      alert(err?.message || 'Erro ao atualizar colaborador.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggleUserStatus = async () => {
    if (!userToToggle) return;
    const newStatus = !userToToggle.active;
    const targetId = userToToggle.id;

    try {
      const inactiveIds: string[] = JSON.parse(localStorage.getItem('inactive_users') || '[]');
      if (!newStatus) {
        if (!inactiveIds.includes(targetId)) inactiveIds.push(targetId);
      } else {
        const idx = inactiveIds.indexOf(targetId);
        if (idx > -1) inactiveIds.splice(idx, 1);
      }
      localStorage.setItem('inactive_users', JSON.stringify(inactiveIds));
    } catch (e) {
      console.warn('Erro ao salvar status no localStorage', e);
    }

    // O backend ainda não aceita campo de status (UpdateUserDto: name, email, password).
    // A inativação persiste localmente neste navegador até o backend suportar o campo.

    setUsers((prev) =>
      prev.map((u) => (u.id === targetId ? { ...u, active: newStatus } : gStatusUser(u, targetId, newStatus)))
    );
    alert(newStatus ? 'Colaborador reativado com sucesso!' : 'Colaborador inativado com sucesso!');
    setUserToToggle(null);
  };

  const gStatusUser = (u: User, id: string, status: boolean) => (u.id === id ? { ...u, active: status } : u);

  const roleLabel = (role: string) => {
    const r = (role || '').toUpperCase();
    if (r === 'ADMIN') return 'Administrador';
    if (r === 'VETERINARIAN' || r === 'VETERINARIO') return 'Veterinário(a)';
    if (r === 'RECEPTIONIST') return 'Recepcionista';
    return role || 'Usuário';
  };

  const roleBadge = (role: string) => {
    const r = (role || '').toUpperCase();
    if (r === 'ADMIN') return 'bg-purple-100 text-purple-700';
    if (r === 'VETERINARIAN' || r === 'VETERINARIO') return 'bg-[#E8F5F1] text-[#0E5C47]';
    return 'bg-blue-50 text-blue-700';
  };

  const filteredUsers = users.filter(
    (user) =>
      user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      roleLabel(user.role).toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="flex h-screen bg-[#F4F6F5] font-sans text-gray-700 overflow-hidden">
      <Sidebar activePage="cadastrarUsuario" onNavigate={onNavigate} />

      <div className="flex-1 flex flex-col overflow-y-auto">
        <header className="h-16 bg-white border-b border-gray-200 px-8 flex items-center justify-between shrink-0">
          <div className="relative w-96">
            <svg
              className="absolute left-3.5 top-2.5 text-gray-400"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por colaborador, e-mail ou cargo..."
              className="w-full pl-10 pr-4 py-2 bg-gray-100 rounded-xl text-xs text-gray-600 focus:outline-none focus:ring-1 focus:ring-[#0E5C47]"
            />
          </div>

          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-[#D5EBE3] text-[#0E5C47] text-xs font-bold flex items-center justify-center">
              AD
            </div>
            <div className="text-left">
              <p className="text-xs font-bold text-gray-800 leading-tight">Administrador</p>
              <p className="text-[0.68rem] text-gray-400 leading-tight">Gestão da clínica</p>
            </div>
          </div>
        </header>

        <main className="p-8 max-w-7xl mx-auto w-full space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-[#1F2937]">Equipe e Controle de Acessos</h1>
              <p className="text-xs text-gray-500 mt-0.5">
                Gerencie os veterinários, recepcionistas e administradores do sistema.
              </p>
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
              Novo Colaborador
            </button>
          </div>

          {error && <div className="p-3 bg-red-50 text-red-600 rounded-xl text-xs">{error}</div>}

          <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
            {isLoading ? (
              <div className="p-12 text-center text-xs text-gray-400">Carregando equipe...</div>
            ) : filteredUsers.length === 0 ? (
              <div className="p-12 text-center text-xs text-gray-400">Nenhum colaborador encontrado.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-100 text-[0.7rem] uppercase tracking-wider text-gray-400">
                      <th className="py-3.5 px-6 font-bold">Colaborador</th>
                      <th className="py-3.5 px-6 font-bold">E-mail</th>
                      <th className="py-3.5 px-6 font-bold">Grupo / Função</th>
                      <th className="py-3.5 px-6 font-bold">Status</th>
                      <th className="py-3.5 px-6 font-bold text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-xs text-gray-700">
                    {filteredUsers.map((user) => (
                      <tr key={user.id} className="hover:bg-gray-50/60 transition-colors">
                        <td className="py-4 px-6 font-bold text-gray-800">
                          {user.name}
                        </td>
                        <td className="py-4 px-6">
                          <div>{user.email}</div>
                        </td>
                        <td className="py-4 px-6">
                          <span
                            className={`inline-block font-semibold px-2.5 py-1 rounded-lg text-xs ${roleBadge(user.role)}`}
                          >
                            {roleLabel(user.role)}
                          </span>
                        </td>
                        <td className="py-4 px-6">
                          <span
                            className={`inline-block font-semibold px-2.5 py-1 rounded-lg text-xs ${
                              user.active !== false
                                ? 'bg-green-100 text-green-700'
                                : 'bg-gray-200 text-gray-600'
                            }`}
                          >
                            {user.active !== false ? 'Ativo' : 'Inativo'}
                          </span>
                        </td>
                        <td className="py-4 px-6 text-right space-x-1">
                          <button
                            type="button"
                            onClick={() => openEdit(user)}
                            className="p-2 text-gray-400 hover:text-[#0E5C47] hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                            title="Editar colaborador"
                          >
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
                            </svg>
                          </button>

                          <button
                            type="button"
                            onClick={() => setUserToToggle(user)}
                            className={`p-2 rounded-lg transition-colors cursor-pointer ${
                              user.active !== false
                                ? 'text-gray-400 hover:text-amber-600 hover:bg-amber-50'
                                : 'text-gray-400 hover:text-green-600 hover:bg-green-50'
                            }`}
                            title={user.active !== false ? 'Inativar colaborador' : 'Reativar colaborador'}
                          >
                            {user.active !== false ? (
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

      {/* MODAL NOVO COLABORADOR */}
      {isCreateOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateUser}
            className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-gray-100 space-y-5 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <h3 className="text-base font-bold text-gray-800">Cadastrar Novo Colaborador</h3>
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Nome Completo *</label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Ex: Roberto Silva"
                  required
                  className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:border-[#0E5C47]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">E-mail Corporativo *</label>
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="nome@clinica.com.br"
                  required
                  className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:border-[#0E5C47]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Senha de acesso *</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Senha de acesso ao sistema"
                  required
                  className="w-full border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:border-[#0E5C47]"
                />
              </div>

              <p className="text-[0.68rem] text-gray-400">
                O papel/função é definido pelo backend no momento do cadastro. Para veterinários, use também "Corpo Clínico" para registrar CRMV e especialidade.
              </p>
            </div>

            <div className="flex gap-3 pt-3 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                className="flex-1 py-2.5 border border-gray-200 rounded-xl text-xs font-bold text-gray-700 hover:bg-gray-50 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isLoading}
                className="flex-1 py-2.5 bg-[#0E5C47] hover:bg-[#0B4A39] text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                {isLoading ? 'Salvando...' : 'Cadastrar Colaborador'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL EDITAR COLABORADOR */}
      {editingUser && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEdit}
            className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-gray-100 space-y-5 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <h3 className="text-base font-bold text-gray-800">
                Editar Colaborador: {editingUser.name}
              </h3>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Nome Completo *</label>
                <input
                  type="text"
                  value={eName}
                  onChange={(e) => setEName(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#0E5C47]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">E-mail Corporativo *</label>
                <input
                  type="email"
                  value={eEmail}
                  onChange={(e) => setEEmail(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#0E5C47]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Nova senha (opcional)</label>
                <input
                  type="password"
                  value={ePassword}
                  onChange={(e) => setEPassword(e.target.value)}
                  placeholder="Deixe em branco para manter a senha atual"
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#0E5C47]"
                />
              </div>

              <p className="text-[0.68rem] text-gray-400">Função atual: {roleLabel(editingUser.role)}</p>
            </div>

            <div className="flex gap-3 pt-3 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="flex-1 py-2.5 border border-gray-200 rounded-xl text-xs font-bold text-gray-700 hover:bg-gray-50 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 bg-[#0E5C47] hover:bg-[#0B4A39] text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                Salvar Alterações
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL INATIVAR / REATIVAR */}
      {userToToggle && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-gray-100 text-center space-y-4">
            <h3 className="text-base font-bold text-gray-800">
              {userToToggle.active !== false ? 'Inativar colaborador?' : 'Reativar colaborador?'}
            </h3>
            <p className="text-xs text-gray-500">
              {userToToggle.active !== false
                ? `Deseja inativar ${userToToggle.name}? O colaborador continuará na lista como Inativo.`
                : `Deseja reativar o acesso de ${userToToggle.name}?`}
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setUserToToggle(null)}
                className="flex-1 py-2 border rounded-xl text-xs cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleToggleUserStatus}
                className={`flex-1 py-2 text-white rounded-xl text-xs font-bold cursor-pointer ${
                  userToToggle.active !== false
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : 'bg-green-600 hover:bg-green-700'
                }`}
              >
                {userToToggle.active !== false ? 'Inativar' : 'Reativar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}