import React, { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { ChatPanel } from './components/ChatPanel';
import { SettingsModal } from './components/SettingsModal';
import { IMessage } from '../server/core/types';

// Connect to the server
const socket = io('http://localhost:3001');

// Default config
const DEFAULT_CONFIG = {
    url: 'http://localhost:4000',
    apiKey: 'sk-test',
    model: 'gpt-3.5-turbo',
    embeddingModel: 'text-embedding-ada-002',
    redmineUrl: '',
    redmineApiKey: '',
    redmineUsername: '',
    redmineProject: '',
    adUrl: '',
    adBaseDn: '',
    adUsername: '',
    adPassword: '',
    greylogUrl: '',
    greylogUsername: '',
    greylogPassword: '',
    brmUrl: '',
    brmUsername: '',
    brmPassword: '',
    systemPrompt: '',
    disabledTools: [] as string[]
};

const App: React.FC = () => {
    const [messages, setMessages] = useState<IMessage[]>([]);
    const [isConnected, setIsConnected] = useState(socket.connected);
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);

    // Config State
    const [config, setConfig] = useState(() => {
        const saved = localStorage.getItem('ai_buddy_config');
        return saved ? JSON.parse(saved) : DEFAULT_CONFIG;
    });

    const [toast, setToast] = useState<{ message: string, type: 'success' | 'error' | 'info' } | null>(null);

    const showToast = (message: string, type: 'success' | 'error' | 'info' = 'info') => {
        setToast({ message, type });
        // Auto dismiss
        setTimeout(() => {
            setToast(null);
        }, 3000);
    };

    useEffect(() => {
        const handleFileIngestRequest = (e: Event) => {
            const detail = (e as CustomEvent).detail;
            if (socket.connected) {
                socket.emit('ingest-file', detail);
                showToast(`Uploading ${detail.name}...`, 'info');
            } else {
                showToast("Cannot ingest file: Not connected to server.", 'error');
            }
        };

        window.addEventListener('ingest-file-request', handleFileIngestRequest);
        return () => window.removeEventListener('ingest-file-request', handleFileIngestRequest);
    }, [isConnected]); // Re-bind if connection status matters, though socket instance is constant.

    useEffect(() => {
        function onConnect() {
            setIsConnected(true);
            // Send config on connect
            socket.emit('configure', config);
        }

        function onDisconnect() {
            setIsConnected(false);
        }

        function onHistory(history: IMessage[]) {
            setMessages(history);
        }

        function onToken(data: { text: string }) {
            setMessages(prev => {
                const lastMsg = prev[prev.length - 1];
                if (lastMsg && lastMsg.role === 'assistant') {
                    // Update last message
                    const updatedMsg = { ...lastMsg, content: (lastMsg.content || '') + data.text };
                    return [...prev.slice(0, -1), updatedMsg];
                } else {
                    // Start new message
                    return [...prev, { role: 'assistant', content: data.text }];
                }
            });
        }

        function onNotification(data: { type: 'success' | 'error', message: string }) {
            showToast(data.message, data.type);
        }

        socket.on('connect', onConnect);
        socket.on('disconnect', onDisconnect);
        socket.on('history', onHistory);
        socket.on('token', onToken);
        socket.on('notification', onNotification);

        // If already connected when mounting
        if (socket.connected) {
            socket.emit('configure', config);
        }

        return () => {
            socket.off('connect', onConnect);
            socket.off('disconnect', onDisconnect);
            socket.off('history', onHistory);
            socket.off('token', onToken);
            socket.off('notification', onNotification);
        };
    }, []); // Removed 'config' dependency to avoid re-bind loops, config is sent on connect/change separately

    const handleSaveConfig = (newConfig: any) => {
        const fullConfig = { ...DEFAULT_CONFIG, ...newConfig };
        setConfig(fullConfig);
        localStorage.setItem('ai_buddy_config', JSON.stringify(fullConfig));
        socket.emit('configure', fullConfig);
        showToast('Settings saved', 'success');
    };

    const handleResetKnowledge = () => {
        if (confirm('Are you sure you want to delete all knowledge? This cannot be undone.')) {
            socket.emit('reset-knowledge');
        }
    };

    const handleIngestUrl = (data: { urls: string[], useAuthenticatedFetch: boolean, content?: string, source?: string }) => {
        socket.emit('ingest-url', data);
        if (data.urls.length > 0) {
            showToast(`Ingesting ${data.urls.length} URL(s)...`, 'info');
        }
    };

    const sendMessage = (text: string) => {
        socket.emit('message', { text });
    };

    const handleNewChat = () => {
        setMessages([]); // Optimistic update
        socket.emit('new-chat');
    };

    return (
        <div className="app-container" style={{ position: 'relative' }}>
            <ChatPanel
                messages={messages}
                onSendMessage={sendMessage}
                onOpenSettings={() => setIsSettingsOpen(true)}
                onNewChat={handleNewChat}
            />

            <SettingsModal
                isOpen={isSettingsOpen}
                onClose={() => setIsSettingsOpen(false)}
                onSave={handleSaveConfig}
                currentConfig={config}
                onResetKnowledge={handleResetKnowledge}
                onIngestUrl={handleIngestUrl}
                onShowToast={showToast}
            />

            {!isConnected && <div className="status-bar disconnected">Disconnected from Server</div>}

            {toast && (
                <div style={{
                    position: 'fixed',
                    bottom: '20px',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    backgroundColor: toast.type === 'error' ? '#d32f2f' : toast.type === 'success' ? '#2e7d32' : '#0288d1',
                    color: 'white',
                    padding: '12px 24px',
                    borderRadius: '4px',
                    zIndex: 10000,
                    boxShadow: '0 3px 6px rgba(0,0,0,0.2)',
                    fontWeight: 500,
                    fontSize: '14px',
                }}>
                    {toast.message}
                </div>
            )}
        </div>
    );
};

export default App;
