import React from 'react';
import { UserIcon, CheckCircleIcon, XCircleIcon, StarIcon } from './icons';

const StatCard = ({ title, value, icon, colorClass, animationDelay }) => (
    <div 
        className="bg-white rounded-lg border border-gray-border shadow-sm p-6 flex flex-col justify-between transition-all duration-300 hover:shadow-lg hover:-translate-y-1 animate-fade-in"
        style={{ animationDelay }}
    >
        <div className="flex items-center gap-4">
            <div className={`flex-shrink-0 w-12 h-12 rounded-full flex items-center justify-center ${colorClass}`}>
                {icon}
            </div>
            <div>
                <p className="text-sm font-medium text-gray-text">{title}</p>
            </div>
        </div>
        <div className="text-right mt-4">
            <p className="text-4xl font-bold text-dark-text">{value}</p>
        </div>
    </div>
);


export const DashboardView = ({ metrics }) => {
    const { totalCandidates, passedToInterview, rejected, averageScore } = metrics;
    
    if (totalCandidates === 0) {
        return (
            <div className="text-center py-20 max-w-lg mx-auto animate-fade-in">
                <h2 className="text-2xl font-bold text-dark-text">Aún no hay datos para el Dashboard</h2>
                <p className="text-gray-text mt-2">
                    Guarda algunos informes de candidatos para empezar a ver las métricas y tendencias de tu proceso de selección aquí.
                </p>
            </div>
        );
    }

    return (
        <div className="max-w-7xl mx-auto animate-fade-in">
            <h2 className="text-3xl font-bold text-dark-text mb-8">Dashboard de Actividad</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <StatCard 
                    title="Candidatos Analizados"
                    value={totalCandidates}
                    icon={<UserIcon />}
                    colorClass="bg-blue-100 text-blue-600"
                    animationDelay="100ms"
                />
                <StatCard 
                    title="Puntuación Promedio"
                    value={averageScore}
                    icon={<StarIcon />}
                    colorClass="bg-yellow-100 text-yellow-600"
                    animationDelay="200ms"
                />
                <StatCard 
                    title="Pasados a Entrevista"
                    value={passedToInterview}
                    icon={<CheckCircleIcon className="h-6 w-6" />}
                    colorClass="bg-green-100 text-green-600"
                    animationDelay="300ms"
                />
                <StatCard 
                    title="Candidatos Rechazados"
                    value={rejected}
                    icon={<XCircleIcon className="h-6 w-6" />}
                    colorClass="bg-red-100 text-red-600"
                    animationDelay="400ms"
                />
            </div>
        </div>
    );
};