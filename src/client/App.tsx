import React, { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { ChatPanel } from './components/ChatPanel';
import { SettingsModal } from './components/SettingsModal';
import { ApprovalDialog } from './components/ApprovalDialog';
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

    const [approvalRequest, setApprovalRequest] = useState<{ tool: string, args: any, tool_call_id: string } | null>(null);

    const showToast = (message: string, type: 'success' | 'error' | 'info' = 'info') => {
        setToast({ message, type });
        // Auto dismiss
        setTimeout(() => {
            setToast(null);
        }, 3000);
    };

    const handleApproveTool = () => {
        if (approvalRequest) {
            socket.emit('approve-tool', { toolCallId: approvalRequest.tool_call_id });
            setApprovalRequest(null);
        }
    };

    const handleRejectTool = () => {
        if (approvalRequest) {
            socket.emit('reject-tool', { toolCallId: approvalRequest.tool_call_id });
            setApprovalRequest(null);
        }
    };

    useEffect(() => {
        // ... (previous useEffect logic) ... 
    }, [isConnected]);

    useEffect(() => {
        function onConnect() {
            setIsConnected(true);
            socket.emit('configure', config);
        }

        function onDisconnect() {
            setIsConnected(false);
        }

        function onHistory(history: IMessage[]) {
            setMessages(history);
        }

        function onToken(data: { text: string }) {
            // Intercept Approval Requests
            if (data.text.startsWith('[APPROVAL_REQUIRED]')) {
                try {
                    const jsonStr = data.text.replace('[APPROVAL_REQUIRED] ', '');
                    const req = JSON.parse(jsonStr);
                    setApprovalRequest(req);
                    return; // Don't show this raw text in chat
                } catch (e) {
                    console.error("Failed to parse approval request", e);
                }
            }

            setMessages(prev => {
                const lastMsg = prev[prev.length - 1];
                if (lastMsg && lastMsg.role === 'assistant') {
                    const content = (lastMsg.content || '') + data.text;
                    // Also check accumulated content if it arrived in chunks
                    if (content.includes('[APPROVAL_REQUIRED]')) {
                        // This is a bit tricky with streaming. Ideally backend sends a specific event.
                        // For now assuming it comes as a distinct token or block.
                    }
                    return [...prev.slice(0, -1), { ...lastMsg, content }];
                } else {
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

            <ApprovalDialog
                isOpen={!!approvalRequest}
                toolName={approvalRequest?.tool || ''}
                args={approvalRequest?.args || {}}
                onApprove={handleApproveTool}
                onReject={handleRejectTool}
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
