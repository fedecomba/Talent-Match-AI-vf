import React from 'react';
import { CalendarIcon, TrashIcon, EyeIcon, BriefcaseIcon } from './icons';

export const SavedReportsView = ({ reports, onView, onDelete }) => {
  if (reports.length === 0) {
    return (
      <div className="text-center py-20 max-w-lg mx-auto animate-fade-in">
        <h2 className="text-2xl font-bold text-dark-text">No hay informes guardados</h2>
        <p className="text-gray-text mt-2">
          Cuando generes y guardes un informe desde la pestaña "Analizador", aparecerá aquí para que lo puedas ver más tarde.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto animate-fade-in">
        <h2 className="text-3xl font-bold text-dark-text mb-8">Informes Guardados</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {reports.map((report, index) => (
                <div 
                  key={report.id} 
                  className="bg-white rounded-lg border border-gray-border shadow-sm p-5 flex flex-col justify-between transition-all duration-300 hover:shadow-xl hover:-translate-y-1 opacity-0 animate-fade-in"
                  style={{ animationDelay: `${index * 100}ms` }}
                >
                    <div className="flex-grow">
                        <h3 className="font-bold text-dark-text text-lg" title={report.title}>
                            {report.title}
                        </h3>
                        <div className="text-sm text-gray-text mt-3 space-y-2">
                            <p className="flex items-center gap-2">
                                <BriefcaseIcon />
                                <span>{report.role} ({report.seniority})</span>
                            </p>
                            <p className="flex items-center gap-2">
                                <CalendarIcon />
                                <span>Guardado el: {new Date(report.date).toLocaleDateString()}</span>
                            </p>
                        </div>
                    </div>
                    <div className="mt-5 pt-4 border-t border-gray-200 flex items-center justify-end gap-2">
                        <button
                            onClick={() => onDelete(report.id)}
                            className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-full transition-all duration-200 hover:scale-110"
                            aria-label="Eliminar informe"
                        >
                            <TrashIcon />
                        </button>
                        <button
                            onClick={() => onView(report.content)}
                            className="flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-fyo-blue text-white rounded-md hover:bg-opacity-90 transition-all duration-200 transform hover:scale-105"
                        >
                            <EyeIcon />
                            Ver Informe
                        </button>
                    </div>
                </div>
            ))}
        </div>
    </div>
  );
};