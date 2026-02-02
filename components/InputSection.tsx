import React, { useCallback, useState } from 'react';
import { SpinnerIcon, BriefcaseIcon, StarIcon, UploadIcon, PlusIcon, TrashIcon, UserIcon, RefreshIcon } from './icons';

const LabeledTextarea = ({ id, label, value, onChange, placeholder, rows = 4, disabled = false }) => (
  <div>
    <label htmlFor={id} className="block text-sm font-medium text-dark-text mb-1">
      {label}
    </label>
    <textarea
      id={id}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      rows={rows}
      className="w-full bg-white border border-gray-border rounded-md shadow-sm p-3 text-dark-text placeholder-gray-400 focus:ring-1 focus:ring-fyo-blue focus:border-fyo-blue transition duration-150 ease-in-out disabled:bg-gray-100 disabled:cursor-not-allowed"
      disabled={disabled}
    />
  </div>
);

const LabeledInput = ({ id, label, value, onChange, placeholder, icon, isLoading = false }) => (
    <div>
        <label htmlFor={id} className="block text-sm font-medium text-dark-text mb-1">{label}</label>
        <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                {icon}
            </div>
            <input 
                type="text"
                id={id}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder={placeholder}
                className="w-full pl-10 pr-3 py-2 bg-white border border-gray-border rounded-md shadow-sm text-dark-text placeholder-gray-400 focus:ring-1 focus:ring-fyo-blue focus:border-fyo-blue transition duration-150 ease-in-out"
            />
            {isLoading && (
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center">
                    <svg className="animate-spin h-5 w-5 text-fyo-blue" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                </div>
            )}
        </div>
    </div>
);


// Fix: Explicitly type component props using React.PropsWithChildren to correctly handle the 'children' prop.
const LabeledSelect = ({ id, label, value, onChange, icon, children }: React.PropsWithChildren<{
    id: string;
    label: string;
    value: string;
    onChange: (value: string) => void;
    icon: React.ReactNode;
}>) => (
     <div>
        <label htmlFor={id} className="block text-sm font-medium text-dark-text mb-1">{label}</label>
        <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                {icon}
            </div>
            <select 
                id={id}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                className={`w-full appearance-none pl-10 pr-8 py-2 bg-white border border-gray-border rounded-md shadow-sm text-dark-text focus:ring-1 focus:ring-fyo-blue focus:border-fyo-blue transition duration-150 ease-in-out ${!value ? 'text-gray-400' : ''}`}
            >
                {children}
            </select>
        </div>
    </div>
);

const FileDropzone = ({ file, onFileChange, id }) => {
  const handleFileChange = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      onFileChange(e.target.files[0]);
    } else {
      onFileChange(null);
    }
  };

  const handleDragOver = (e) => e.preventDefault();
  const handleDrop = (e) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onFileChange(e.dataTransfer.files[0]);
    }
  };
  
  return (
    <label 
      htmlFor={id}
      className="flex justify-center w-full h-32 px-4 transition bg-white border-2 border-gray-300 border-dashed rounded-md appearance-none cursor-pointer hover:border-gray-400 focus:outline-none"
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      <span className="flex flex-col items-center justify-center text-center space-y-2 text-gray-text">
        <UploadIcon />
        {file ? (
          <span>Archivo seleccionado: <strong>{file.name}</strong></span>
        ) : (
          <span className="font-medium">
            Arrastra y suelta o <span className="text-fyo-blue underline">haz clic para añadir</span>
          </span>
        )}
      </span>
      <input type="file" id={id} name="file_upload" className="hidden" accept=".pdf" onChange={handleFileChange} />
    </label>
  );
};


export const InputSection = ({
  roleName,
  setRoleName,
  seniority,
  setSeniority,
  jobDescriptionText,
  jobDescriptionFile,
  onJDChange,
  candidates,
  setCandidates,
  onGenerate,
  onNewReport,
  isLoading,
  error,
}) => {
  
  const handleCandidateChange = (id, field, value) => {
    setCandidates(
      candidates.map(c => (c.id === id ? { ...c, [field]: value } : c))
    );
  };

  const handleCandidateFileChange = (id, file) => {
    handleCandidateChange(id, 'file', file);
  };

  const addCandidate = () => {
    if (candidates.length < 3) {
        setCandidates([
        ...candidates,
        { id: Date.now(), name: '', analysis: '', file: null },
        ]);
    }
  };

  const removeCandidate = (id) => {
    if (candidates.length > 1) {
      setCandidates(candidates.filter(c => c.id !== id));
    }
  };


  return (
    <section className="bg-white p-6 rounded-lg border border-gray-border shadow-sm flex flex-col gap-8">
      <div>
          <h2 className="text-2xl font-bold text-dark-text">1. Define la Posición</h2>
          <p className="text-sm text-gray-text mt-1">Especifica los detalles del rol que estás buscando.</p>
      </div>
      
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <LabeledInput 
                id="roleName"
                label="Nombre del Rol"
                value={roleName}
                onChange={setRoleName}
                placeholder="Ej. Gerente de Oficina Corporativa"
                icon={<BriefcaseIcon />}
            />
            <LabeledSelect
                id="seniority"
                label="Nivel de Seniority"
                value={seniority}
                onChange={setSeniority}
                icon={<StarIcon />}
            >
                <option value="" disabled>Seleccionar Nivel de Seniority...</option>
                <option value="Analyst">Analista</option>
                <option value="Specialist">Especialista</option>
                <option value="Lead">Líder</option>
                <option value="Manager">Gerente</option>
            </LabeledSelect>
        </div>
        
        <div>
            <label className="block text-sm font-medium text-dark-text mb-2">
                Descripción del Puesto (JD)
            </label>
            <FileDropzone 
                id="jd-file-upload"
                file={jobDescriptionFile}
                onFileChange={(file) => onJDChange(file, '')}
            />
            <p className="text-center text-sm text-gray-500 my-2">O</p>
            <textarea
                id="jobDescription"
                value={jobDescriptionText}
                onChange={(e) => onJDChange(null, e.target.value)}
                placeholder="Pega la descripción completa del puesto aquí."
                rows={6}
                className="w-full bg-white border border-gray-border rounded-md shadow-sm p-3 text-dark-text placeholder-gray-400 focus:ring-1 focus:ring-fyo-blue focus:border-fyo-blue transition duration-150 ease-in-out disabled:bg-gray-100 disabled:text-gray-500"
                disabled={!!jobDescriptionFile}
            />
            {jobDescriptionFile && (
            <p className="text-sm text-gray-600 mt-1">
                Usando archivo: <strong>{jobDescriptionFile.name}</strong>. Para usar texto, elimina el archivo.
            </p>
            )}
        </div>
      </div>
      
      <div className="border-t border-gray-200 pt-8 flex flex-col gap-4">
        <div>
            <h2 className="text-2xl font-bold text-dark-text">2. Añade Candidatos</h2>
            <p className="text-sm text-gray-text mt-1">Añade hasta 3 candidatos para su análisis y comparación.</p>
        </div>

        <div className="flex flex-col gap-6">
            {candidates.map((candidate, index) => (
            <div key={candidate.id} className="bg-light-blue p-4 border border-gray-border rounded-lg flex flex-col gap-4 relative animate-slide-down" style={{ animationDelay: `${index * 100}ms` }}>
                 <div className="flex justify-between items-center">
                    <h3 className="font-bold text-dark-text">Candidato {index + 1}</h3>
                    {candidates.length > 1 && (
                        <button 
                            onClick={() => removeCandidate(candidate.id)} 
                            className="p-1 text-gray-400 hover:text-red-500 rounded-full hover:bg-red-100 transition-all duration-200 hover:scale-110"
                            aria-label="Eliminar candidato"
                        >
                            <TrashIcon />
                        </button>
                    )}
                </div>
                <LabeledInput
                    id={`candidate-name-${candidate.id}`}
                    label="Nombre del Candidato"
                    icon={<UserIcon />}
                    placeholder="Ej. Juan Pérez"
                    value={candidate.name}
                    onChange={(value) => handleCandidateChange(candidate.id, 'name', value)}
                />
                <div>
                <label className="block text-sm font-medium text-dark-text mb-1">CV del Candidato (PDF)</label>
                <FileDropzone 
                    id={`cv-file-upload-${candidate.id}`}
                    file={candidate.file}
                    onFileChange={(file) => handleCandidateFileChange(candidate.id, file)}
                />
                </div>
            </div>
            ))}

            <button 
                onClick={addCandidate}
                disabled={candidates.length >= 3}
                className="w-full flex items-center justify-center gap-2 py-2 px-4 border-2 border-dashed border-gray-300 rounded-md text-fyo-blue font-semibold hover:bg-light-blue hover:border-fyo-blue transition-all duration-200 transform hover:scale-[1.02] disabled:bg-gray-100 disabled:text-gray-400 disabled:border-gray-200 disabled:cursor-not-allowed"
            >
                <PlusIcon />
                Añadir Candidato
            </button>
             {candidates.length >= 3 && <p className="text-xs text-center text-gray-500">Se ha alcanzado el límite de 3 candidatos.</p>}

        </div>
      </div>
      
      {error && (
        <div className="bg-red-100 border border-red-300 text-red-700 px-4 py-3 rounded-md text-sm">
          {error}
        </div>
      )}

      <div className="pt-4 flex flex-col gap-3">
        <button
            onClick={onGenerate}
            disabled={isLoading}
            className="w-full flex items-center justify-center bg-fyo-teal hover:bg-opacity-90 disabled:bg-gray-400 disabled:cursor-not-allowed text-white font-bold py-3 px-4 rounded-lg shadow-xl hover:shadow-2xl transition duration-300 ease-in-out transform hover:scale-105"
        >
            {isLoading ? (
            <>
                <SpinnerIcon />
                Analizando...
            </>
            ) : (
            'Generar Informe'
            )}
        </button>
        <button
            onClick={onNewReport}
            className="w-full flex items-center justify-center gap-2 text-gray-600 font-semibold py-3 px-4 rounded-lg hover:bg-gray-100 border border-gray-300 transition-all duration-200 transform hover:scale-[1.02]"
            aria-label="Start a new report"
        >
            <RefreshIcon />
            Empezar Nuevo Informe
        </button>
      </div>
    </section>
  );
};