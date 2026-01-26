import React, { useState, useEffect, useCallback } from 'react';
import { Settings, X, Save, Trash2, Database, Kanban, Key, Globe, Terminal, Cpu, Search, Server, Wrench, Upload, FileText } from 'lucide-react';

interface SettingsModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSave: (config: any) => void;
    currentConfig: any;
    onResetKnowledge: () => void;
    onIngestUrl: (data: { urls: string[], useAuthenticatedFetch: boolean, content?: string, source?: string }) => void;
    onShowToast: (message: string, type: 'success' | 'error' | 'info') => void;
}

const AVAILABLE_TOOLS = {
    general: [
        { id: 'web_search', name: 'DDG Web Search, free but limited' },
        { id: 'brave_web_search', name: 'Brave Search (Requires API Key)' },
        { id: 'get_current_datetime', name: 'Get Current Date & Time' },
        { id: 'read_url', name: 'Read URL Content' },
        { id: 'powershell_command', name: 'PowerShell Command Execution' }
    ],
    redmine: [
        { id: 'search_redmine_issues', name: 'Search Tickets' },
        { id: 'get_redmine_issue', name: 'Get Ticket Details' },
        { id: 'get_my_issues', name: 'Get My Issues' },
        { id: 'get_project_issues', name: 'Get Project Issues' },
        { id: 'update_redmine_ticket', name: 'Update Ticket (HITL)' }
    ],
    ad: [
        { id: 'get_ad_user', name: 'Get AD User' },
        { id: 'get_ad_group', name: 'Get AD Group' },
        { id: 'get_ad_computer', name: 'Get AD Computer' },
        { id: 'search_ad', name: 'General AD Search' }
    ],
    greylog: [
        { id: 'search_logs', name: 'Search Logs' }
    ],
    brm: [
        { id: 'get_brm_device', name: 'Get Device by Name' },
        { id: 'search_brm_devices', name: 'Search Devices' },
        { id: 'get_brm_user', name: 'Get User Account' }
    ],
    knowledge: [
        { id: 'ingest_url', name: 'Ingest URL' },
        { id: 'ingest_text', name: 'Ingest Text' },
        { id: 'query_knowledge', name: 'Query Knowledge' },
        { id: 'reset_knowledge', name: 'Reset Knowledge' }
    ]
};

export const SettingsModal: React.FC<SettingsModalProps> = ({
    isOpen, onClose, onSave, currentConfig, onResetKnowledge, onIngestUrl, onShowToast
}) => {
    const [activeTab, setActiveTab] = useState('general');

    // State
    const [url, setUrl] = useState('');
    const [apiKey, setApiKey] = useState('');
    const [braveApiKey, setBraveApiKey] = useState('');
    const [model, setModel] = useState('');
    const [embeddingModel, setEmbeddingModel] = useState('');

    // Integrations
    const [redmineUrl, setRedmineUrl] = useState('');
    const [redmineApiKey, setRedmineApiKey] = useState('');
    const [redmineUsername, setRedmineUsername] = useState('');
    const [redmineProject, setRedmineProject] = useState('');

    const [adUrl, setAdUrl] = useState('');
    const [adBaseDn, setAdBaseDn] = useState('');

    const [greylogUrl, setGreylogUrl] = useState('');

    const [brmUrl, setBrmUrl] = useState('');

    // Customization
    const [systemPrompt, setSystemPrompt] = useState('');
    const [disabledTools, setDisabledTools] = useState<string[]>([]);

    // Data
    const [manualIngestUrl, setManualIngestUrl] = useState('');
    const [useAuthenticatedFetch, setUseAuthenticatedFetch] = useState(false);

    const [manualText, setManualText] = useState('');
    const [dragActive, setDragActive] = useState(false);

    useEffect(() => {
        if (isOpen) {
            setUrl(currentConfig.url || '');
            setApiKey(currentConfig.apiKey || '');
            setBraveApiKey(currentConfig.braveApiKey || '');
            setModel(currentConfig.model || '');
            setEmbeddingModel(currentConfig.embeddingModel || 'text-embedding-ada-002');

            setRedmineUrl(currentConfig.redmineUrl || '');
            setRedmineApiKey(currentConfig.redmineApiKey || '');
            setRedmineUsername(currentConfig.redmineUsername || '');
            setRedmineProject(currentConfig.redmineProject || '');

            setAdUrl(currentConfig.adUrl || '');
            setAdBaseDn(currentConfig.adBaseDn || '');

            setGreylogUrl(currentConfig.greylogUrl || '');

            setBrmUrl(currentConfig.brmUrl || '');

            setSystemPrompt(currentConfig.systemPrompt || '');
            setDisabledTools(currentConfig.disabledTools || []);
        }
    }, [isOpen, currentConfig]);

    if (!isOpen) return null;

    const handleSave = () => {
        onSave({
            url, apiKey, model, embeddingModel,
            braveApiKey,
            redmineUrl, redmineApiKey, redmineUsername, redmineProject,
            adUrl, adBaseDn,
            greylogUrl,
            brmUrl,
            systemPrompt, disabledTools
        });
        onClose();
    };

    const handleIngestClick = async () => {
        if (manualIngestUrl.trim()) {
            const urls = manualIngestUrl.split('\n').map(u => u.trim()).filter(u => u);

            if (useAuthenticatedFetch) {
                // Interactive Ingest Mode
                if ((window as any).electronAPI) {
                    for (const url of urls) {
                        try {
                            // We can only handle one interactive flow at a time reasonably
                            // But loop works if the user is patient.
                            const content = await (window as any).electronAPI.ingestAuth(url);
                            onIngestUrl({ urls: [], useAuthenticatedFetch: true, content, source: url });
                            onShowToast(`Successfully ingested content from ${url}`, 'success');
                        } catch (error) {
                            console.error('Interactive ingest failed:', error);
                            onShowToast(`Failed to ingest ${url}: ${error}`, 'error');
                        }
                    }
                } else {
                    onShowToast("Authenticated ingest requires the desktop application (Electron).", 'error');
                }
            } else {
                // Bulk Server-Side Ingest
                onIngestUrl({ urls, useAuthenticatedFetch: false });
            }

            setManualIngestUrl('');
        }
    };



    const handleTextIngest = () => {
        if (!manualText.trim()) return;

        // App.tsx sends 'ingest-url'. 
    };

    const handleFileDrop = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setDragActive(false);

        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
            const file = e.dataTransfer.files[0];
            const reader = new FileReader();

            reader.onload = (event) => {
                const content = event.target?.result; // ArrayBuffer
                if (content) {
                    // Emit ingest-file
                    // onIngestFile(file.name, content, file.type);
                    // Since I don't have the prop yet, I'll stub it.
                    const event = new CustomEvent('ingest-file-request', {
                        detail: { name: file.name, content, type: file.type }
                    });
                    window.dispatchEvent(event);
                }
            };

            reader.readAsArrayBuffer(file);
        }
    };

    const handleDrag = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.type === "dragenter" || e.type === "dragover") {
            setDragActive(true);
        } else if (e.type === "dragleave") {
            setDragActive(false);
        }
    };

    const handleManualTextIngest = () => {
        if (!manualText.trim()) return;
        const blob = new Blob([manualText], { type: 'text/plain' });
        const file = new File([blob], "manual_paste.txt", { type: "text/plain" });

        // Reuse file logic
        const reader = new FileReader();
        reader.onload = (event) => {
            const content = event.target?.result;
            if (content) {
                const event = new CustomEvent('ingest-file-request', {
                    detail: { name: "Manual Paste", content, type: 'text/plain' }
                });
                window.dispatchEvent(event);
                setManualText('');
                onShowToast("Text sent for ingestion", "info");
            }
        };
        reader.readAsArrayBuffer(file);
    };

    const toggleTool = (toolId: string) => {
        setDisabledTools(prev =>
            prev.includes(toolId)
                ? prev.filter(t => t !== toolId)
                : [...prev, toolId]
        );
    };

    // Helper to render tool toggles for a category
    const renderToolToggles = (category: keyof typeof AVAILABLE_TOOLS) => (
        <div className="tool-toggles-section">
            <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#666', marginBottom: '8px' }}>Enabled Tools</div>
            <div className="tools-grid-mini">
                {AVAILABLE_TOOLS[category].map(tool => (
                    <div key={tool.id} className="tool-item">
                        <input
                            type="checkbox"
                            id={`tool-${tool.id}`}
                            checked={!disabledTools.includes(tool.id)}
                            onChange={() => toggleTool(tool.id)}
                        />
                        <label htmlFor={`tool-${tool.id}`}>{tool.name}</label>
                    </div>
                ))}
            </div>
        </div>
    );

    const tabs = [
        { id: 'general', label: 'General', icon: <Globe size={16} /> },
        { id: 'integrations', label: 'Integrations', icon: <Server size={16} /> },
        { id: 'system', label: 'System', icon: <Terminal size={16} /> },
        { id: 'data', label: 'Data', icon: <Database size={16} /> },
    ];

    return (
        <div className="modal-overlay">
            <div className="modal-content large">
                <div className="modal-header">
                    <h2><Settings size={20} style={{ marginRight: '8px' }} /> Settings</h2>
                    <button onClick={onClose} className="icon-button"><X size={20} /></button>
                </div>

                <div className="tabs-header">
                    {tabs.map(tab => (
                        <button
                            key={tab.id}
                            className={`tab-button ${activeTab === tab.id ? 'active' : ''}`}
                            onClick={() => setActiveTab(tab.id)}
                        >
                            {tab.icon} <span>{tab.label}</span>
                        </button>
                    ))}
                </div>

                <div className="modal-body scrollable">
                    {activeTab === 'general' && (
                        <>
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
                                <label>Brave Search API Key</label>
                                <input type="password" value={braveApiKey} onChange={(e) => setBraveApiKey(e.target.value)} placeholder="BS-..." />
                            </div>
                            <div className="form-group">
                                <label>Chat Model</label>
                                <input type="text" value={model} onChange={(e) => setModel(e.target.value)} placeholder="gpt-3.5-turbo" />
                            </div>
                            <div className="form-group">
                                <label>Embedding Model</label>
                                <input type="text" value={embeddingModel} onChange={(e) => setEmbeddingModel(e.target.value)} placeholder="text-embedding-ada-002" />
                            </div>

                            <hr className="divider" />
                            <div className="section-header"><Wrench size={16} style={{ marginRight: '6px' }} /> Core Tools</div>
                            {renderToolToggles('general')}
                        </>
                    )}

                    {activeTab === 'integrations' && (
                        <>
                            <div className="section-header"><Kanban size={16} style={{ marginRight: '6px' }} /> Redmine</div>
                            <div className="form-row">
                                <div className="form-group">
                                    <label>URL</label>
                                    <input type="text" value={redmineUrl} onChange={(e) => setRedmineUrl(e.target.value)} />
                                </div>
                                <div className="form-group">
                                    <label>API Key</label>
                                    <input type="password" value={redmineApiKey} onChange={(e) => setRedmineApiKey(e.target.value)} />
                                </div>
                            </div>
                            <div className="form-row">
                                <div className="form-group">
                                    <label>Username</label>
                                    <input type="text" value={redmineUsername} onChange={(e) => setRedmineUsername(e.target.value)} />
                                </div>
                                <div className="form-group">
                                    <label>Project ID</label>
                                    <input type="text" value={redmineProject} onChange={(e) => setRedmineProject(e.target.value)} />
                                </div>
                            </div>
                            {renderToolToggles('redmine')}

                            <hr className="divider" />
                            <div className="section-header"><Key size={16} style={{ marginRight: '6px' }} /> Active Directory</div>
                            <div className="form-row">
                                <div className="form-group">
                                    <label>LDAP URL</label>
                                    <input type="text" value={adUrl} onChange={(e) => setAdUrl(e.target.value)} />
                                </div>
                                <div className="form-group">
                                    <label>Base DN</label>
                                    <input type="text" value={adBaseDn} onChange={(e) => setAdBaseDn(e.target.value)} />
                                </div>
                            </div>
                            <div className="form-info" style={{ fontSize: '0.8rem', color: '#888', marginBottom: '10px' }}>
                                Authentication is handled via system credentials (Passthrough/SSO).
                            </div>
                            {renderToolToggles('ad')}

                            <hr className="divider" />
                            <div className="section-header"><Search size={16} style={{ marginRight: '6px' }} /> Greylog</div>
                            <div className="form-group">
                                <label>URL</label>
                                <input type="text" value={greylogUrl} onChange={(e) => setGreylogUrl(e.target.value)} />
                            </div>
                            <div className="form-info" style={{ fontSize: '0.8rem', color: '#888', marginBottom: '10px' }}>
                                Authentication is handled via system credentials (Passthrough/SSO).
                            </div>
                            {renderToolToggles('greylog')}

                            <hr className="divider" />
                            <div className="section-header"><Cpu size={16} style={{ marginRight: '6px' }} /> BRM</div>
                            <div className="form-group">
                                <label>URL</label>
                                <input type="text" value={brmUrl} onChange={(e) => setBrmUrl(e.target.value)} />
                            </div>
                            <div className="form-info" style={{ fontSize: '0.8rem', color: '#888', marginBottom: '10px' }}>
                                Authentication is handled via system credentials (Passthrough/SSO).
                            </div>
                            {renderToolToggles('brm')}
                        </>
                    )}

                    {activeTab === 'system' && (
                        <>
                            <div className="form-group full-height">
                                <label>Agent System Prompt</label>
                                <div className="info-text">
                                    Override the default behavior. Leave empty to use built-in logic.
                                </div>
                                <textarea
                                    className="code-editor"
                                    value={systemPrompt}
                                    onChange={(e) => setSystemPrompt(e.target.value)}
                                    placeholder="You are an IT assistant..."
                                    style={{ minHeight: '300px' }}
                                />
                            </div>
                        </>
                    )}

                    {activeTab === 'data' && (
                        <>
                            <div className="section-header">Knowledge Base</div>
                            <div className="form-group">
                                <label>Manual Ingest URL (One per line)</label>
                                <textarea
                                    className="code-editor"
                                    value={manualIngestUrl}
                                    onChange={(e) => setManualIngestUrl(e.target.value)}
                                    placeholder="https://example.com&#10;https://internal.site/doc"
                                    style={{ minHeight: '80px', marginBottom: '8px', fontFamily: 'monospace' }}
                                />
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                        <input
                                            type="checkbox"
                                            id="chk-auth-ingest"
                                            checked={useAuthenticatedFetch}
                                            onChange={(e) => setUseAuthenticatedFetch(e.target.checked)}
                                        />
                                        <label htmlFor="chk-auth-ingest" style={{ marginBottom: 0, cursor: 'pointer' }}>Use Authenticated Fetch. Required for SharePoint and other sites that require login.</label>
                                    </div>
                                    <button onClick={handleIngestClick} className="secondary-button" disabled={!manualIngestUrl.trim()}>
                                        <Database size={14} style={{ marginRight: '4px' }} /> Ingest
                                    </button>
                                </div>
                            </div>
                            {renderToolToggles('knowledge')}

                            <hr className="divider" />
                            <div className="section-header">Direct Ingestion</div>
                            <div className="form-group">
                                <label>Paste Text Content</label>
                                <div style={{ display: 'flex', gap: '8px' }}>
                                    <textarea
                                        className="code-editor"
                                        value={manualText}
                                        onChange={(e) => setManualText(e.target.value)}
                                        placeholder="Paste text here to ingest directly..."
                                        style={{ minHeight: '80px', flex: 1, fontFamily: 'monospace' }}
                                    />
                                    <button onClick={handleManualTextIngest} className="secondary-button" style={{ alignSelf: 'flex-start' }} disabled={!manualText.trim()}>
                                        <Database size={14} style={{ marginRight: '4px' }} /> Ingest
                                    </button>
                                </div>
                            </div>

                            <div
                                className={`drop-zone ${dragActive ? 'active' : ''}`}
                                onDragEnter={handleDrag}
                                onDragLeave={handleDrag}
                                onDragOver={handleDrag}
                                onDrop={handleFileDrop}
                                style={{
                                    border: '2px dashed #ccc',
                                    borderRadius: '8px',
                                    padding: '20px',
                                    textAlign: 'center',
                                    color: '#666',
                                    marginBottom: '16px',
                                    backgroundColor: dragActive ? '#f0f9ff' : 'transparent',
                                    cursor: 'pointer'
                                }}
                            >
                                <Upload size={24} style={{ marginBottom: '8px', opacity: 0.5 }} />
                                <div>Drag & Drop files here</div>
                                <div style={{ fontSize: '0.75rem', color: '#999' }}>.txt, .pdf, .docx</div>
                            </div>

                            <hr className="divider" />
                            <div className="form-group">
                                <label style={{ color: '#ff4d4f' }}>Danger Zone</label>
                                <button onClick={onResetKnowledge} className="danger-button" style={{ width: '100%' }}>
                                    <Trash2 size={14} style={{ marginRight: '6px' }} /> Reset Knowledge Base
                                </button>
                            </div>
                        </>
                    )}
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
