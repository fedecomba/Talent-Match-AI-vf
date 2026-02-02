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

import React, { useMemo, useRef, useState, useEffect } from 'react';
import { SpinnerIcon, DocumentIcon, SaveIcon, CheckCircleIcon, ExclamationTriangleIcon, XCircleIcon, DownloadIcon, ChevronDownIcon, SendIcon } from './icons';

const parseReport = (report) => {
    if (!report) return null;

    const verdictMatch = report.match(/\*\*0\. VEREDICTO EJECUTIVO:\*\*\s*({[\s\S]*?})(?=\n\n---)/);
    let verdict = null;
    if (verdictMatch && verdictMatch[1]) {
        try {
            verdict = JSON.parse(verdictMatch[1].trim());
        } catch (e) {
            console.error("No se pudo analizar el JSON del veredicto:", e);
        }
    }

    const titleMatch = report.match(/\*\*1\. TÍTULO DEL INFORME:\*\*\s*([\s\S]*?)(?=\n\n---)/);
    
    // Match for comparative reports
    const rankingTableMatch = report.match(/\*\*2\. RANKING DE CANDIDATOS Y RECOMENDACIÓN FINAL:\*\*\s*([\s\S]*?)(?=\n\n---)/);
    
    // Match for single candidate reports
    const summaryAndVerdictMatch = report.match(/\*\*2\. (?:RESUMEN EJECUTIVO Y VEREDICTO|FICHA TÉCNICA Y RECOMENDACIÓN):\*\*\s*([\s\S]*?)(?=\n\n---)/);
    
    const comparisonTableMatch = report.match(/\*\*3\. TABLA COMPARATIVA DE RIESGOS Y FORTALEZAS:\*\*\s*([\s\S]*?)(?=\n\n---)/);
    
    // For single candidate report, the analysis is in section 3
    const singleCandidateAnalysisMatch = report.match(/\*\*3\. ANÁLISIS DETALLADO: FORTALEZAS Y RIESGOS:\*\*\s*([\s\S]*?)(?=\n\n---)/);

    const skillsComparisonMatch = report.match(/\*\*4\. COMPARATIVA DE HABILIDADES CLAVE:\*\*\s*([\s\S]*?)(?=\n\n---)/);
    
    const nextStepMatch = report.match(/\*\*[45]\. SIGUIENTE PASO SUGERIDO[^:]*:\*\*\s*([\s\S]*)/);
    
    const isComparative = !!rankingTableMatch;
    
    return {
        verdict,
        title: titleMatch ? titleMatch[1].trim() : 'Informe de Análisis',
        summary: isComparative 
            ? (rankingTableMatch ? rankingTableMatch[1].trim() : '')
            : (summaryAndVerdictMatch ? summaryAndVerdictMatch[1].trim() : ''),
        analysis: singleCandidateAnalysisMatch ? singleCandidateAnalysisMatch[1].trim() : '',
        comparisonTable: comparisonTableMatch ? comparisonTableMatch[1].trim() : '',
        skillsComparison: skillsComparisonMatch ? skillsComparisonMatch[1].trim() : '',
        nextStep: nextStepMatch ? nextStepMatch[1].trim() : '',
        isComparative,
    };
};

const renderMarkdown = (markdown, onGenerateInterviewScript) => {
    if (!window.marked) return { __html: '' };
    
    let html = window.marked.parse(markdown);

    const placeholderRegex = /\[ACTION:GENERATE_INTERVIEW:([^\]]+)\]/g;
    html = html.replace(placeholderRegex, (match, candidateName) => {
        const trimmedName = candidateName.trim();
        return `
            <button 
              class="generate-interview-btn bg-fyo-teal text-white text-xs font-bold py-1 px-3 rounded-full hover:bg-fyo-blue transition-colors duration-200"
              data-candidate-name="${trimmedName}"
            >
              Generar Guion
            </button>
        `;
    });

    const tagsRegex = /\[TAGS:([^\]]+)\]/g;
    const colors = [
      'bg-blue-100 text-blue-800', 'bg-green-100 text-green-800',
      'bg-yellow-100 text-yellow-800', 'bg-purple-100 text-purple-800',
      'bg-pink-100 text-pink-800', 'bg-indigo-100 text-indigo-800',
      'bg-teal-100 text-teal-800',
    ];

    const getColorForSkill = (skill) => {
      let hash = 0;
      if (skill.length === 0) return colors[0];
      for (let i = 0; i < skill.length; i++) {
        hash = skill.charCodeAt(i) + ((hash << 5) - hash);
        hash = hash & hash; // Convert to 32bit integer
      }
      return colors[Math.abs(hash) % colors.length];
    };

    html = html.replace(tagsRegex, (match, skillsList) => {
        const skills = skillsList.split(',').map(s => s.trim()).filter(Boolean);
        if (skills.length === 0) return 'No se detectaron habilidades clave.';
        
        return `<div class="flex flex-wrap items-center">${skills.map(skill => 
            `<span class="inline-block ${getColorForSkill(skill)} text-xs font-semibold mr-2 mb-2 px-2.5 py-0.5 rounded-full">${skill}</span>`
        ).join(' ')}</div>`;
    });

    return { __html: html };
};

// Fix: Explicitly type component props using React.PropsWithChildren to correctly handle the 'children' prop.
const AccordionSection = ({ title, children, isOpen, onToggle }: React.PropsWithChildren<{
  title: string;
  isOpen: boolean;
  onToggle: () => void;
}>) => {
  const contentRef = useRef(null);
  return (
    <div className="bg-white rounded-lg border border-gray-border shadow-sm mt-4 overflow-hidden">
      <button
        onClick={onToggle}
        className="w-full flex justify-between items-center p-4 text-left"
        aria-expanded={isOpen}
      >
        <h3 className="text-lg font-bold text-fyo-blue">{title}</h3>
        <ChevronDownIcon className={`h-6 w-6 text-gray-500 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} />
      </button>
      <div
        ref={contentRef}
        style={{ maxHeight: isOpen ? `${contentRef.current?.scrollHeight}px` : '0px' }}
        className="transition-[max-height] duration-500 ease-in-out overflow-hidden"
      >
        <div className="p-6 border-t border-gray-200">
          {children}
        </div>
      </div>
    </div>
  );
};

const ChatWithReport = ({ history, isLoading, onSendMessage }) => {
    const [newMessage, setNewMessage] = useState('');
    const chatEndRef = useRef(null);

    useEffect(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [history]);

    const handleSend = (e) => {
        e.preventDefault();
        if (newMessage.trim() && !isLoading) {
            onSendMessage(newMessage.trim());
            setNewMessage('');
        }
    };

    return (
        <div className="mt-8 border-t-2 border-fyo-blue pt-6 animate-fade-in">
            <h3 className="text-xl font-bold text-dark-text mb-4">Análisis Interactivo</h3>
            <div className="bg-white border border-gray-border rounded-lg shadow-sm p-4 h-96 flex flex-col">
                <div className="flex-grow overflow-y-auto space-y-4 pr-2">
                    {history.map((msg, index) => (
                        <div key={index} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                            <div className={`max-w-md p-3 rounded-lg shadow-sm ${msg.role === 'user' ? 'bg-fyo-blue text-white' : 'bg-gray-100 text-dark-text'}`}>
                                <div className="prose prose-sm max-w-none" dangerouslySetInnerHTML={{ __html: window.marked.parse(msg.text) }}></div>
                            </div>
                        </div>
                    ))}
                    {isLoading && (
                        <div className="flex justify-start">
                             <div className="max-w-md p-3 rounded-lg bg-gray-100 text-dark-text">
                                 <div className="flex items-center gap-2 text-sm text-gray-text">
                                     <svg className="animate-spin h-4 w-4 text-fyo-blue" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                                     <span>Pensando...</span>
                                 </div>
                             </div>
                        </div>
                    )}
                    <div ref={chatEndRef} />
                </div>
                <form onSubmit={handleSend} className="mt-4 flex items-center gap-2 border-t pt-4">
                    <input
                        type="text"
                        value={newMessage}
                        onChange={(e) => setNewMessage(e.target.value)}
                        placeholder="Ej: ¿Por qué Juan tiene mayor puntaje?"
                        className="flex-grow w-full bg-white border border-gray-border rounded-md shadow-sm p-3 text-dark-text placeholder-gray-400 focus:ring-1 focus:ring-fyo-blue focus:border-fyo-blue transition duration-150 ease-in-out"
                        disabled={isLoading}
                    />
                    <button
                        type="submit"
                        disabled={isLoading || !newMessage.trim()}
                        className="flex-shrink-0 p-3 bg-fyo-teal text-white rounded-md hover:bg-opacity-90 disabled:bg-gray-400 disabled:cursor-not-allowed transition-all duration-200 transform hover:scale-105"
                        aria-label="Enviar mensaje"
                    >
                        <SendIcon />
                    </button>
                </form>
            </div>
        </div>
    );
};

const VerdictCard = ({ candidateName, justification }) => (
  <div className="bg-gradient-to-br from-fyo-cyan to-fyo-blue text-white p-5 rounded-lg border border-blue-300 shadow-lg mb-6 animate-slide-down">
    <div className="flex items-center gap-4">
      <div className="flex-shrink-0">
        <CheckCircleIcon className="h-10 w-10 text-white" />
      </div>
      <div>
        <p className="text-sm font-semibold opacity-90 tracking-wider">RECOMENDACIÓN PRINCIPAL</p>
        <h3 className="text-2xl font-bold mt-1">Proceder con {candidateName}</h3>
        <p className="text-sm mt-2 opacity-95">{justification}</p>
      </div>
    </div>
  </div>
);


export const ReportDisplay = ({ report, isLoading, onGenerateInterviewScript, onSave, isSaved, isViewingSaved, chatHistory, isChatLoading, onSendChatMessage }) => {
  const reportContainerRef = useRef(null);
  const [openSections, setOpenSections] = useState(new Set(['summary']));
  
  const parsedData = useMemo(() => {
    const data = parseReport(report);
    if(data) {
        // Reset open sections when a new report is generated
        const newOpenSections = new Set(['summary']);
        if (data.skillsComparison) {
            newOpenSections.add('skills');
        }
        setOpenSections(newOpenSections);
    }
    return data;
  }, [report]);

  const toggleSection = (sectionId) => {
      setOpenSections(prev => {
        const newSet = new Set(prev);
        if (newSet.has(sectionId)) {
          newSet.delete(sectionId);
        } else {
          newSet.add(sectionId);
        }
        return newSet;
      });
    };

  const handleReportClick = (e) => {
    const target = e.target;
    const button = target.closest('.generate-interview-btn');
    if (button && button.getAttribute('data-candidate-name')) {
      const candidateName = button.getAttribute('data-candidate-name');
      if(candidateName) {
        onGenerateInterviewScript(candidateName);
      }
    }
  };

  const handleDownloadPdf = () => {
    // Fix: Check for existence of jspdf and html2canvas on window object
    if (!reportContainerRef.current || !window.jspdf || !window.html2canvas) {
        console.error("Dependencias de generación de PDF no encontradas.");
        return;
    }
    
    // Fix: Access jspdf and html2canvas from window object
    const { jsPDF } = window.jspdf;
    const html2canvas = window.html2canvas;

    const reportElement = reportContainerRef.current;
    const title = parsedData?.title || 'Informe_Candidato';
    const fileName = `${title.replace(/\s+/g, '_')}.pdf`;

    html2canvas(reportElement, {
        scale: 2, 
        useCORS: true,
        scrollY: -window.scrollY
    }).then((canvas) => {
        const imgData = canvas.toDataURL('image/png');
        const pdf = new jsPDF({
            orientation: 'portrait',
            unit: 'pt',
            format: 'a4'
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


  const renderContent = () => {
    if (isLoading) {
      return (
        <div className="flex flex-col items-center justify-center h-full text-gray-text">
          <SpinnerIcon />
          <p className="mt-4 text-lg">Generando el informe...</p>
          <p className="text-sm">Esto puede tardar unos segundos.</p>
        </div>
      );
    }

    if (!report || !parsedData) {
      return (
        <div className="flex flex-col items-center justify-center h-full text-center text-gray-text">
            <DocumentIcon />
            <h3 className="text-xl font-semibold text-dark-text mt-4">Resultados del Análisis</h3>
            <p className="mt-2 max-w-md">
                Los resultados del análisis de documentos se mostrarán aquí.
            </p>
        </div>
      );
    }
    
    const { verdict, title, summary, analysis, comparisonTable, skillsComparison, nextStep } = parsedData;

    return (
        <div >
            {verdict && <VerdictCard candidateName={verdict.candidato} justification={verdict.justificacion} />}

            <div className="flex justify-between items-start mb-6">
                <h2 className="text-2xl font-bold text-dark-text">{title}</h2>
                <div className="flex items-center gap-2 flex-shrink-0">
                    {!isViewingSaved && (
                        <button 
                            onClick={onSave}
                            disabled={isSaved}
                            className="flex items-center gap-2 px-4 py-2 text-sm font-semibold border rounded-md transition-all duration-200 transform hover:scale-105 disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-400 disabled:border-gray-300 bg-white hover:bg-light-blue text-fyo-blue border-fyo-blue"
                        >
                            <SaveIcon />
                            {isSaved ? 'Guardado ✓' : 'Guardar'}
                        </button>
                    )}
                    {report && (
                       <button
                           onClick={handleDownloadPdf}
                           className="p-2 text-gray-500 hover:text-fyo-blue rounded-full hover:bg-light-blue transition-all duration-200 transform hover:scale-110"
                           aria-label="Descargar Informe como PDF"
                       >
                           <DownloadIcon />
                       </button>
                    )}
                </div>
            </div>
            
            <div ref={reportContainerRef} onClick={handleReportClick}>
                {(summary) && (
                    <AccordionSection 
                        title={'Resumen y Veredicto'}
                        isOpen={openSections.has('summary')}
                        onToggle={() => toggleSection('summary')}
                    >
                        <div
                            className="prose prose-slate max-w-none prose-table:w-full prose-table:border prose-table:border-gray-200 prose-thead:bg-gray-50 prose-th:p-2 prose-th:border-b-2 prose-td:p-2 prose-td:border-b"
                            dangerouslySetInnerHTML={renderMarkdown(summary, onGenerateInterviewScript)}
                        />
                    </AccordionSection>
                )}
            
                 {(analysis) && (
                    <AccordionSection 
                        title="Análisis Detallado"
                        isOpen={openSections.has('analysis')}
                        onToggle={() => toggleSection('analysis')}
                    >
                        <div
                            className="prose prose-slate max-w-none prose-table:w-full prose-table:border prose-table:border-gray-200 prose-thead:bg-gray-50 prose-th:p-2 prose-th:border-b-2 prose-td:p-2 prose-td:border-b"
                            dangerouslySetInnerHTML={renderMarkdown(analysis, onGenerateInterviewScript)}
                        />
                    </AccordionSection>
                )}
            
                {comparisonTable && (
                    <AccordionSection 
                        title="Tabla Comparativa"
                        isOpen={openSections.has('comparison')}
                        onToggle={() => toggleSection('comparison')}
                    >
                        <div
                            className="prose prose-slate max-w-none prose-table:w-full prose-table:border prose-table:border-gray-200 prose-thead:bg-gray-50 prose-th:p-2 prose-th:border-b-2 prose-td:p-2 prose-td:border-b"
                            dangerouslySetInnerHTML={renderMarkdown(comparisonTable, onGenerateInterviewScript)}
                        />
                    </AccordionSection>
                )}

                {skillsComparison && (
                    <AccordionSection 
                        title="Comparativa de Habilidades Clave"
                        isOpen={openSections.has('skills')}
                        onToggle={() => toggleSection('skills')}
                    >
                        <div
                            className="prose prose-slate max-w-none prose-table:w-full prose-table:border prose-table:border-gray-200 prose-thead:bg-gray-50 prose-th:p-2 prose-th:border-b-2 prose-td:p-2 prose-td:border-b"
                            dangerouslySetInnerHTML={renderMarkdown(skillsComparison, onGenerateInterviewScript)}
                        />
                    </AccordionSection>
                )}

                {nextStep && (
                    <AccordionSection 
                        title="Siguiente Paso Sugerido"
                        isOpen={openSections.has('nextStep')}
                        onToggle={() => toggleSection('nextStep')}
                    >
                        <div
                            className="prose prose-slate max-w-none"
                            dangerouslySetInnerHTML={renderMarkdown(nextStep, onGenerateInterviewScript)}
                        />
                    </AccordionSection>
                )}
            </div>
            {!isViewingSaved && chatHistory && chatHistory.length > 0 && (
                <ChatWithReport
                    history={chatHistory}
                    isLoading={isChatLoading}
                    onSendMessage={onSendChatMessage}
                />
            )}
        </div>
    );
  };

  return (
    <section className="bg-gray-100 p-6 rounded-lg border border-gray-border shadow-inner min-h-[500px] lg:min-h-0 overflow-y-auto">
        {renderContent()}
    </section>
  );
};