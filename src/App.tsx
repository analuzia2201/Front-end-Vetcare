import { useState, useEffect } from 'react';
import LoginPage from './LoginPage';
import PatientsListPage from './PatientsListPage';
import RegisterPage from './RegisterPage';
import UserRegisterPage from './UserRegisterPage';
import RecuperarSenha from './RecoverPasswordPage';
import UnderConstruction from './UnderConstruction';
import AppointmentsPage from './AppointmentsPage';
import MedicalRecordsPage from './MedicalRecordsPage';
import PrescriptionsPage from './PrescriptionsPage';
import VaccinationsPage from './VaccinationsPage';
import PaymentsPage from './PaymentsPage';
import VeterinariansPage from './VeterinariansPage';

export default function App() {
  const [currentPage, setCurrentPage] = useState<string>('login');

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      setCurrentPage('lista');
    } else {
      setCurrentPage('login');
    }
  }, []);

  const handleNavigate = (page: string) => {
    if (page === 'login') {
      localStorage.removeItem('token');
      setCurrentPage('login');
      return;
    }
    setCurrentPage(page);
  };

  // Páginas do sistema
  if (currentPage === 'login') {
    return (
      <LoginPage 
        onNavigateToList={() => setCurrentPage('lista')} 
        onNavigate={handleNavigate}
      />
    );
  }
  if (currentPage === 'recover-password') {
    return <RecuperarSenha />;
  }
  if (currentPage === 'lista') {
    return <PatientsListPage onNavigate={handleNavigate} />;
  }
  if (currentPage === 'cadastro') {
    return <RegisterPage onNavigate={handleNavigate} />;
  }
  if (currentPage === 'cadastrarUsuario') {
    return <UserRegisterPage onNavigate={handleNavigate} />;
  }
  if (currentPage === 'agenda') {
    return <AppointmentsPage onNavigate={handleNavigate} />;
  }
  if (currentPage === 'prontuarios') {
    return <MedicalRecordsPage onNavigate={handleNavigate} />;
  }
  if (currentPage === 'receitas') {
    return <PrescriptionsPage onNavigate={handleNavigate} />;
  }
  if (currentPage === 'vacinas') {
    return <VaccinationsPage onNavigate={handleNavigate} />;
  }
  if (currentPage === 'financeiro') {
    return <PaymentsPage onNavigate={handleNavigate} />;
  }
  if (currentPage === 'veterinarios') {
    return <VeterinariansPage onNavigate={handleNavigate} />;
  }

  // Para qualquer outra página pendente do menu lateral
  return <UnderConstruction pageName={currentPage} onNavigate={handleNavigate} />;
}