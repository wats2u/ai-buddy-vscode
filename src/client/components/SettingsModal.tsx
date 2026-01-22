import React, { useState, useEffect } from 'react';
import { Settings, X, Save } from 'lucide-react';

interface SettingsModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSave: (config: { url: string; apiKey: string; model: string }) => void;
    currentConfig: { url: string; apiKey: string; model: string };
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose, onSave, currentConfig }) => {
    const [url, setUrl] = useState(currentConfig.url);
    const [apiKey, setApiKey] = useState(currentConfig.apiKey);
    const [model, setModel] = useState(currentConfig.model);

    useEffect(() => {
        if (isOpen) {
            setUrl(currentConfig.url);
            setApiKey(currentConfig.apiKey);
            setModel(currentConfig.model);
        }
    }, [isOpen, currentConfig]);

    if (!isOpen) return null;

    const handleSave = () => {
        onSave({ url, apiKey, model });
        onClose();
    };

    return (
        <div className="modal-overlay">
            <div className="modal-content">
                <div className="modal-header">
                    <h2><Settings size={20} style={{ marginRight: '8px' }} /> Configuration</h2>
                    <button onClick={onClose} className="icon-button"><X size={20} /></button>
                </div>
                <div className="modal-body">
                    <div className="form-group">
                        <label>LiteLM URL</label>
                        <input
                            type="text"
                            value={url}
                            onChange={(e) => setUrl(e.target.value)}
                            placeholder="http://localhost:4000"
                        />
                        <small>The base URL where your LiteLM proxy is running.</small>
                    </div>
                    <div className="form-group">
                        <label>API Key</label>
                        <input
                            type="password"
                            value={apiKey}
                            onChange={(e) => setApiKey(e.target.value)}
                            placeholder="sk-..."
                        />
                    </div>
                    <div className="form-group">
                        <label>Model Name</label>
                        <input
                            type="text"
                            value={model}
                            onChange={(e) => setModel(e.target.value)}
                            placeholder="gpt-3.5-turbo"
                        />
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
