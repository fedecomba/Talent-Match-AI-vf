// Fix: Add global declarations for window properties from external libraries
declare global {
  interface Window {
    jspdf: any;
    html2canvas: any;
    marked: {
      parse: (markdown: string) => string;
    };
  }
}

import React, { useState, useEffect, useRef } from 'react';
import { InputSection } from './components/InputSection';
import { ReportDisplay } from './components/ReportDisplay';
import { generateComparativeReport, analyzeCv, generateSingleCandidateReport, extractTextFromPdf, generateInterviewQuestions, isApiKeyConfigured, askFollowUpQuestion } from './services/geminiService';
import { FolderIcon, SearchIcon, LogoIcon, DownloadIcon, DashboardIcon } from './components/icons';
import { SavedReportsView } from './components/SavedReportsView';
import { DashboardView } from './components/DashboardView';

const LoadingOverlay = ({ steps }) => {
    const [currentStep, setCurrentStep] = useState(0);

    useEffect(() => {
        const intervalId = setInterval(() => {
            setCurrentStep(prevStep => (prevStep + 1) % steps.length);
        }, 2500);

        return () => clearInterval(intervalId);
    }, [steps.length]);

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 animate-fade-in-backdrop">
            <div className="bg-white rounded-lg shadow-2xl p-8 max-w-sm w-full text-center animate-scale-in">
                <svg className="animate-spin h-12 w-12 text-fyo-blue mx-auto" xmlns="http://www.w.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <h3 className="text-xl font-bold text-dark-text mt-6">Generando reporte...</h3>
                <p className="text-gray-text mt-2">Esto puede tardar unos segundos.</p>
                <div className="mt-6 h-6">
                    <p className="text-fyo-teal font-medium transition-opacity duration-500">{steps[currentStep]}</p>
                </div>
            </div>
        </div>
    );
};

const ApiKeyWarning = () => (
  <div className="bg-red-100 border-l-4 border-red-500 text-red-800 p-4" role="alert">
    <p className="font-bold">Error de Configuración Crítico</p>
    <p>La clave API de Gemini no se ha encontrado. Para solucionar esto en Vercel, ve a <strong>Settings &gt; Environment Variables</strong> en tu proyecto y asegúrate de que exista una variable llamada <code>VITE_API_KEY</code> con tu clave. <strong>Después de añadirla, debes volver a desplegar (redeploy) el proyecto.</strong></p>
  </div>
);


const App = () => {
  const [roleName, setRoleName] = useState('');
  const [seniority, setSeniority] = useState('');
  const [jobDescriptionText, setJobDescriptionText] = useState('');
  const [jobDescriptionFile, setJobDescriptionFile] = useState(null);
  
  const [candidates, setCandidates] = useState([
    { id: Date.now(), name: '', analysis: '', file: null },
  ]);
  
  const [report, setReport] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const [lastAnalyses, setLastAnalyses] = useState([]);
  const [lastJobDescription, setLastJobDescription] = useState('');
  const [interviewModalData, setInterviewModalData] = useState(null);
  
  const [chatHistory, setChatHistory] = useState([]);
  const [isChatLoading, setIsChatLoading] = useState(false);

  const [view, setView] = useState('analyzer');
  const [savedReports, setSavedReports] = useState([]);
  const [isReportSaved, setIsReportSaved] = useState(false);
  const [viewingSavedReport, setViewingSavedReport] = useState(false);
  const interviewModalContentRef = useRef(null);

  const [dashboardMetrics, setDashboardMetrics] = useState({
    totalCandidates: 0,
    passedToInterview: 0,
    rejected: 0,
    averageScore: 0,
  });

  useEffect(() => {
    try {
      const storedReports = localStorage.getItem('savedReports');
      if (storedReports) {
        setSavedReports(JSON.parse(storedReports));
      }
    } catch (e) {
      console.error("No se pudieron cargar los informes desde localStorage", e);
      setSavedReports([]);
    }
  }, []);

  // Calculate dashboard metrics whenever savedReports changes
  useEffect(() => {
    const calculateMetrics = () => {
        let totalCandidates = 0;
        let passedToInterview = 0;
        let rejected = 0;
        let totalScore = 0;
        let candidatesWithScores = 0;

        savedReports.forEach(report => {
            const reportContent = report.content;
            
            // Regex to find all candidates, scores, and recommendations in tables
            const singleCandidateRegex = /\| Candidato\s*\|\s*([^|\n]+?)\s*\|\s*[\s\S]*?\| Puntuación General\s*\|\s*(\d+)\s*\|\s*[\s\S]*?\| Veredicto Final\s*\|\s*(PROCEDER A ENTREVISTA|REVISAR CON ATENCIÓN|RECHAZAR)\s*\|/;
            const comparativeRankingRegex = /\| (?:1º|2º|3º)\s*\|\s*([^|\n]+?)\s*\|\s*(\d+)\s*\|\s*(PROCEDER A ENTREVISTA|REVISAR CON ATENCIÓN|RECHAZAR)/g;

            // Check for single candidate report structure
            const singleMatch = reportContent.match(singleCandidateRegex);
            if (singleMatch) {
                totalCandidates += 1;
                const score = parseInt(singleMatch[2], 10);
                if (!isNaN(score)) {
                    totalScore += score;
                    candidatesWithScores += 1;
                }
                if (singleMatch[3] === 'PROCEDER A ENTREVISTA') passedToInterview += 1;
                if (singleMatch[3] === 'RECHAZAR') rejected += 1;
            } else {
                 // Check for comparative report structure
                let match;
                while ((match = comparativeRankingRegex.exec(reportContent)) !== null) {
                    totalCandidates += 1;
                    const score = parseInt(match[2], 10);
                    if (!isNaN(score)) {
                        totalScore += score;
                        candidatesWithScores += 1;
                    }
                    if (match[3] === 'PROCEDER A ENTREVISTA') passedToInterview += 1;
                    if (match[3] === 'RECHAZAR') rejected += 1;
                }
            }
        });

        const averageScore = candidatesWithScores > 0 ? parseFloat((totalScore / candidatesWithScores).toFixed(1)) : 0;

        setDashboardMetrics({ totalCandidates, passedToInterview, rejected, averageScore });
    };

    calculateMetrics();
  }, [savedReports]);

  const saveReportsToLocalStorage = (reports) => {
    try {
        localStorage.setItem('savedReports', JSON.stringify(reports));
    } catch (e) {
        console.error("No se pudieron guardar los informes en localStorage", e);
    }
  };


  const handleJDChange = (file, text) => {
    if (file) {
      setJobDescriptionFile(file);
      setJobDescriptionText(''); 
    } else {
      setJobDescriptionFile(null);
      setJobDescriptionText(text);
    }
  };


  const handleGenerateReport = async () => {
    let currentJd = jobDescriptionText;
    if (!jobDescriptionFile && !jobDescriptionText.trim()) {
        setError('Por favor, proporciona la descripción del puesto, ya sea subiendo un PDF o pegando el texto.');
        return;
    }
     if (!roleName || !seniority) {
      setError('Por favor, completa el nombre del rol y el Nivel de Seniority.');
      return;
    }

    const candidatesToProcess = candidates.filter(c => c.file && c.name.trim());
    
    if (candidatesToProcess.length === 0) {
      setError("Se requiere el nombre y el CV (PDF) de al menos un candidato para generar el informe.");
      return;
    }

    setIsLoading(true);
    setError(null);
    setReport('');
    setLastAnalyses([]);
    setLastJobDescription('');
    setIsReportSaved(false);
    setViewingSavedReport(false);
    setChatHistory([]);
    setIsChatLoading(false);


    try {
        if (jobDescriptionFile && !jobDescriptionText.trim()) {
            currentJd = await extractTextFromPdf(jobDescriptionFile);
        }

      const fullJobDescription = `Posición: ${roleName}\nNivel de Seniority: ${seniority}\n\nDescripción:\n${currentJd}`;
      setLastJobDescription(fullJobDescription);
      
      const analyses = [];
      for (const candidate of candidatesToProcess) {
          if (!candidate.file) continue; // Should not happen due to filter, but for safety
          try {
              const analysis = await analyzeCv(fullJobDescription, candidate.file);
              analyses.push(analysis);
          } catch (e) {
              // Fix: Propagate the original, more descriptive error message to the user.
              // This makes it clear if the issue is a missing API key versus a file processing error.
              throw new Error(`Error con ${candidate.name}: ${e.message}`);
          }
      }

      const candidatesWithAnalyses = candidatesToProcess.map((candidate, index) => ({
        name: candidate.name,
        analysis: analyses[index],
      }));
      setLastAnalyses(candidatesWithAnalyses);
      
      let generatedReport = '';
      if (candidatesWithAnalyses.length === 1) {
          generatedReport = await generateSingleCandidateReport(
              fullJobDescription,
              candidatesWithAnalyses[0]
          );
      } else {
          generatedReport = await generateComparativeReport(
              fullJobDescription,
              candidatesWithAnalyses
          );
      }
      
      setReport(generatedReport);
      setChatHistory([
        { role: 'model', text: '¡Informe generado! Ahora puedes chatear conmigo para profundizar. ¿Qué te gustaría saber sobre estos candidatos?' }
      ]);

    } catch (e) {
      console.error(e);
      setError(e.message || 'Ocurrió un error al generar el informe. Por favor, inténtalo de nuevo.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGenerateInterviewScript = async (candidateName) => {
    const candidate = lastAnalyses.find(c => c.name === candidateName);
    if (!candidate || !lastJobDescription) {
        setError("No se encontraron datos de análisis para generar el guion.");
        return;
    }

    setInterviewModalData({ candidateName, isLoading: true });

    try {
        const script = await generateInterviewQuestions(lastJobDescription, candidate);
        setInterviewModalData({ candidateName, script, isLoading: false });
    } catch (e) {
        console.error(`Error al generar preguntas de entrevista para ${candidateName}`, e);
        setInterviewModalData(null);
        setError(`No se pudieron generar las preguntas para ${candidateName}.`);
    }
  };
  
  const handleSaveReport = () => {
    const titleMatch = report.match(/\*\*1\. TÍTULO DEL INFORME:\*\*\s*(.*)/);
    const title = titleMatch ? titleMatch[1] : `Informe del ${new Date().toLocaleDateString()}`;

    const newReport = {
      id: `report-${Date.now()}`,
      title,
      role: roleName,
      seniority,
      date: new Date().toISOString(),
      content: report,
    };
    
    const updatedReports = [...savedReports, newReport];
    setSavedReports(updatedReports);
    saveReportsToLocalStorage(updatedReports);
    setIsReportSaved(true);
  };

  const handleDeleteReport = (reportId) => {
    const updatedReports = savedReports.filter(r => r.id !== reportId);
    setSavedReports(updatedReports);
    saveReportsToLocalStorage(updatedReports);
  };
  
  const handleViewReport = (reportContent) => {
    setReport(reportContent);
    setViewingSavedReport(true);
    setIsReportSaved(true); // A saved report is, by definition, saved
    setView('analyzer');
  };
  
  const handleDownloadInterviewScript = () => {
    // Fix: Check for existence of jspdf and html2canvas on window object
    if (!interviewModalContentRef.current || !interviewModalData || !window.jspdf || !window.html2canvas) {
      console.error("Dependencias de generación de PDF no encontradas.");
      return;
    }

    // Fix: Access jspdf and html2canvas from window object
    const { jsPDF } = window.jspdf;
    const html2canvas = window.html2canvas;
    const scriptElement = interviewModalContentRef.current;
    const fileName = `Guion_Entrevista_${interviewModalData.candidateName.replace(/\s+/g, '_')}.pdf`;

    html2canvas(scriptElement, { scale: 2, useCORS: true, scrollY: -window.scrollY }).then((canvas) => {
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'pt',
        format: 'a4',
      });

      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      const canvasWidth = canvas.width;
      const canvasHeight = canvas.height;
      const ratio = canvasWidth / pdfWidth;
      const imgHeight = canvasHeight / ratio;

      let heightLeft = imgHeight;
      let position = 0;

      pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, imgHeight);
      heightLeft -= pdfHeight;

      while (heightLeft > 0) {
        position -= pdfHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, imgHeight);
        heightLeft -= pdfHeight;
      }
      pdf.save(fileName);
    });
  };

  const handleNewReport = () => {
    setRoleName('');
    setSeniority('');
    setJobDescriptionText('');
    setJobDescriptionFile(null);
    setCandidates([{ id: Date.now(), name: '', analysis: '', file: null }]);
    setReport('');
    setError(null);
    setLastAnalyses([]);
    setLastJobDescription('');
    setIsReportSaved(false);
    setViewingSavedReport(false);
    setChatHistory([]);
    setIsChatLoading(false);
    window.scrollTo(0, 0);
  };

  const handleSendChatMessage = async (message) => {
    const updatedChatHistory = [...chatHistory, { role: 'user', text: message }];
    setChatHistory(updatedChatHistory);
    setIsChatLoading(true);

    try {
      const response = await askFollowUpQuestion(
        lastJobDescription,
        lastAnalyses,
        updatedChatHistory,
        message
      );
      setChatHistory([...updatedChatHistory, { role: 'model', text: response }]);
    } catch (e) {
      console.error("Error en el chat:", e);
      setChatHistory([...updatedChatHistory, { role: 'model', text: `Lo siento, ocurrió un error. ${e.message}` }]);
    } finally {
      setIsChatLoading(false);
    }
  };

  const renderInterviewModal = () => {
    if (!interviewModalData) return null;

    return (
      <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4 animate-fade-in">
        <div className="bg-white rounded-lg shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col">
          <header className="p-4 border-b flex justify-between items-center sticky top-0 bg-white z-10">
            <h3 className="text-lg font-bold text-dark-text">Guion de Entrevista para {interviewModalData.candidateName}</h3>
            <div className="flex items-center gap-2">
                {!interviewModalData.isLoading && interviewModalData.script && (
                  <button
                      onClick={handleDownloadInterviewScript}
                      className="p-2 text-gray-500 hover:text-fyo-blue rounded-full hover:bg-light-blue transition-all duration-200 transform hover:scale-110"
                      aria-label="Descargar guion como PDF"
                  >
                      <DownloadIcon />
                  </button>
                )}
                <button 
                  onClick={() => setInterviewModalData(null)} 
                  className="text-gray-400 hover:text-gray-600 text-3xl font-light leading-none transition-transform duration-200 transform hover:scale-125"
                  aria-label="Cerrar modal"
                >
                  &times;
                </button>
            </div>
          </header>
          <main className="p-6 overflow-y-auto" ref={interviewModalContentRef}>
            {interviewModalData.isLoading ? (
              <div className="flex flex-col items-center justify-center h-64 text-gray-text">
                <svg className="animate-spin h-8 w-8 text-fyo-blue" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                <p className="mt-4 text-lg">Generando preguntas...</p>
              </div>
            ) : (
              <div 
                className="prose prose-slate max-w-none prose-headings:text-fyo-blue" 
                // Fix: Access marked.parse from the window object
                dangerouslySetInnerHTML={{ __html: window.marked.parse(interviewModalData.script || 'No se pudo generar el contenido.') }} 
              />
            )}
          </main>
        </div>
      </div>
    );
  };
  
    const getLoadingSteps = () => {
        const steps = ['Analizando la descripción del puesto...'];
        candidates
            .filter(c => c.file && c.name)
            .forEach(c => steps.push(`Procesando el CV de ${c.name}...`));
        steps.push('Comparando fortalezas y debilidades...');
        steps.push('Compilando el informe final...');
        return steps;
    };


  const renderView = () => {
    switch (view) {
      case 'analyzer':
        return (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 max-w-7xl mx-auto">
            <InputSection
              roleName={roleName}
              setRoleName={setRoleName}
              seniority={seniority}
              setSeniority={setSeniority}
              jobDescriptionText={jobDescriptionText}
              jobDescriptionFile={jobDescriptionFile}
              onJDChange={handleJDChange}
              candidates={candidates}
              setCandidates={setCandidates}
              onGenerate={handleGenerateReport}
              onNewReport={handleNewReport}
              isLoading={isLoading}
              error={error}
            />
            <ReportDisplay 
              report={report} 
              isLoading={isLoading}
              onGenerateInterviewScript={handleGenerateInterviewScript}
              onSave={handleSaveReport}
              isSaved={isReportSaved}
              isViewingSaved={viewingSavedReport}
              chatHistory={chatHistory}
              isChatLoading={isChatLoading}
              onSendChatMessage={handleSendChatMessage}
            />
          </div>
        );
      case 'saved':
        return (
          <SavedReportsView 
            reports={savedReports}
            onView={handleViewReport}
            onDelete={handleDeleteReport}
          />
        );
      case 'dashboard':
        return (
          <DashboardView metrics={dashboardMetrics} />
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-gray-bg font-sans">
      {!isApiKeyConfigured && <ApiKeyWarning />}
      <header className="bg-white shadow-sm sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center py-4">
                <div className="flex items-center space-x-3">
                   <LogoIcon />
                   <h1 className="text-2xl font-bold text-dark-text tracking-tight">TalentMatch <span className="text-fyo-blue">AI</span></h1>
                </div>
                <nav className="flex items-center space-x-2 bg-gray-100 p-1 rounded-lg">
                    <button
                        onClick={() => setView('analyzer')}
                        className={`flex items-center space-x-2 px-4 py-2 rounded-md font-semibold text-sm transition-all duration-200 transform hover:scale-105 ${
                            view === 'analyzer' ? 'bg-white text-fyo-blue shadow-sm' : 'text-gray-text hover:bg-gray-200'
                        }`}
                    >
                        <SearchIcon />
                        <span>Analizador</span>
                    </button>
                    <button
                        onClick={() => setView('saved')}
                        className={`flex items-center space-x-2 px-4 py-2 rounded-md font-semibold text-sm transition-all duration-200 transform hover:scale-105 ${
                             view === 'saved' ? 'bg-white text-fyo-blue shadow-sm' : 'text-gray-text hover:bg-gray-200'
                        }`}
                    >
                        <FolderIcon />
                        <span>Guardados</span>
                    </button>
                     <button
                        onClick={() => setView('dashboard')}
                        className={`flex items-center space-x-2 px-4 py-2 rounded-md font-semibold text-sm transition-all duration-200 transform hover:scale-105 ${
                             view === 'dashboard' ? 'bg-white text-fyo-blue shadow-sm' : 'text-gray-text hover:bg-gray-200'
                        }`}
                    >
                        <DashboardIcon />
                        <span>Dashboard</span>
                    </button>
                </nav>
            </div>
        </div>
      </header>
      <main className="p-4 md:p-8">
        {renderView()}
      </main>
      {view === 'analyzer' && isLoading && <LoadingOverlay steps={getLoadingSteps()} />}
      {renderInterviewModal()}
    </div>
  );
};

export default App;