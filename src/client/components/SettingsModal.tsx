import React, { useState, useEffect } from 'react';
import { Settings, X, Save, Trash2, Database, Kanban } from 'lucide-react';

interface SettingsModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSave: (config: any) => void;
    currentConfig: any;
    onResetKnowledge: () => void;
    onIngestUrl: (url: string) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
    isOpen, onClose, onSave, currentConfig, onResetKnowledge, onIngestUrl
}) => {
    // LLM Config
    const [url, setUrl] = useState(currentConfig.url);
    const [apiKey, setApiKey] = useState(currentConfig.apiKey);
    const [model, setModel] = useState(currentConfig.model);
    const [embeddingModel, setEmbeddingModel] = useState(currentConfig.embeddingModel);

    // Redmine Config
    const [redmineUrl, setRedmineUrl] = useState(currentConfig.redmineUrl || '');
    const [redmineApiKey, setRedmineApiKey] = useState(currentConfig.redmineApiKey || '');
    const [redmineUsername, setRedmineUsername] = useState(currentConfig.redmineUsername || '');
    const [redmineProject, setRedmineProject] = useState(currentConfig.redmineProject || '');

    // Manual Ingestion State
    const [manualIngestUrl, setManualIngestUrl] = useState('');

    useEffect(() => {
        if (isOpen) {
            setUrl(currentConfig.url);
            setApiKey(currentConfig.apiKey);
            setModel(currentConfig.model);
            setEmbeddingModel(currentConfig.embeddingModel || 'text-embedding-ada-002');

            setRedmineUrl(currentConfig.redmineUrl || '');
            setRedmineApiKey(currentConfig.redmineApiKey || '');
            setRedmineUsername(currentConfig.redmineUsername || '');
            setRedmineProject(currentConfig.redmineProject || '');
        }
    }, [isOpen, currentConfig]);

    if (!isOpen) return null;

    const handleSave = () => {
        onSave({
            url, apiKey, model, embeddingModel,
            redmineUrl, redmineApiKey, redmineUsername, redmineProject
        });
        onClose();
    };

    const handleIngestClick = () => {
        if (manualIngestUrl) {
            onIngestUrl(manualIngestUrl);
            setManualIngestUrl(''); // Clear input
        }
    };

    return (
        <div className="modal-overlay">
            <div className="modal-content">
                <div className="modal-header">
                    <h2><Settings size={20} style={{ marginRight: '8px' }} /> Configuration</h2>
                    <button onClick={onClose} className="icon-button"><X size={20} /></button>
                </div>
                <div className="modal-body">
                    {/* LLM Config Section */}
                    <div className="section-header">LLM Connection</div>
                    <div className="form-group">
                        <label>LiteLM URL</label>
                        <input type="text" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="http://localhost:4000" />
                    </div>
                    <div className="form-group">
                        <label>API Key</label>
                        <input type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder="sk-..." />
                    </div>
                    <div className="form-group">
                        <label>Chat Model Name</label>
                        <input type="text" value={model} onChange={(e) => setModel(e.target.value)} placeholder="gpt-3.5-turbo" />
                    </div>
                    <div className="form-group">
                        <label>Embedding Model Name</label>
                        <input type="text" value={embeddingModel} onChange={(e) => setEmbeddingModel(e.target.value)} placeholder="text-embedding-ada-002" />
                    </div>

                    <hr className="divider" />

                    {/* Redmine Config Section */}
                    <div className="section-header"><Kanban size={16} style={{ marginRight: '6px' }} /> Redmine Integration</div>
                    <div className="form-group">
                        <label>Redmine Base URL</label>
                        <input type="text" value={redmineUrl} onChange={(e) => setRedmineUrl(e.target.value)} placeholder="https://redmine.example.com" />
                    </div>
                    <div className="form-group">
                        <label>Redmine API Key</label>
                        <input type="password" value={redmineApiKey} onChange={(e) => setRedmineApiKey(e.target.value)} placeholder="your-api-key" />
                    </div>
                    <div className="form-group">
                        <label>Redmine Username</label>
                        <input type="text" value={redmineUsername} onChange={(e) => setRedmineUsername(e.target.value)} placeholder="username" />
                    </div>
                    <div className="form-group">
                        <label>Default Project ID</label>
                        <input type="text" value={redmineProject} onChange={(e) => setRedmineProject(e.target.value)} placeholder="project-id" />
                    </div>

                    <hr className="divider" />

                    {/* Knowledge Base Section */}
                    <div className="section-header">Knowledge Base Controls</div>
                    <div className="form-group">
                        <label>Manual Ingest URL</label>
                        <div style={{ display: 'flex', gap: '8px' }}>
                            <input
                                type="text"
                                value={manualIngestUrl}
                                onChange={(e) => setManualIngestUrl(e.target.value)}
                                placeholder="https://example.com"
                                style={{ flex: 1 }}
                            />
                            <button onClick={handleIngestClick} className="secondary-button" disabled={!manualIngestUrl}>
                                <Database size={14} style={{ marginRight: '4px' }} /> Ingest
                            </button>
                        </div>
                    </div>
                    <div className="form-group">
                        <label>Dangerous Actions</label>
                        <button onClick={onResetKnowledge} className="danger-button" style={{ width: '100%' }}>
                            <Trash2 size={14} style={{ marginRight: '6px' }} /> Reset Knowledge Base
                        </button>
                    </div>
                </div>

                <div className="modal-footer">
                    <button onClick={handleSave} className="primary-button">
                        <Save size={16} style={{ marginRight: '6px' }} /> Save & Restart
                    </button>
                </div>
            </div>
        </div>
    );
};
