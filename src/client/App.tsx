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

        function onNotification(data: { type: 'success' | 'error', message: string }) {
            // Simple alert for now, could be a toast later
            alert(`${data.type.toUpperCase()}: ${data.message}`);
        }

        socket.on('connect', onConnect);
        socket.on('disconnect', onDisconnect);
        socket.on('history', onHistory);
        socket.on('notification', onNotification);

        // If already connected when mounting
        if (socket.connected) {
            socket.emit('configure', config);
        }

        return () => {
            socket.off('connect', onConnect);
            socket.off('disconnect', onDisconnect);
            socket.off('history', onHistory);
            socket.off('notification', onNotification);
        };
    }, []);

    const handleSaveConfig = (newConfig: any) => {
        const fullConfig = { ...DEFAULT_CONFIG, ...newConfig };
        setConfig(fullConfig);
        localStorage.setItem('ai_buddy_config', JSON.stringify(fullConfig));
        socket.emit('configure', fullConfig);
    };

    const handleResetKnowledge = () => {
        if (confirm('Are you sure you want to delete all knowledge? This cannot be undone.')) {
            socket.emit('reset-knowledge');
        }
    };

    const handleIngestUrl = (data: { urls: string[], useAuthenticatedFetch: boolean, content?: string, source?: string }) => {
        socket.emit('ingest-url', data);
    };

    const sendMessage = (text: string) => {
        socket.emit('message', { text });
    };

    const handleNewChat = () => {
        setMessages([]); // Optimistic update
        socket.emit('new-chat');
    };

    return (
        <div className="app-container">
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
            />

            {!isConnected && <div className="status-bar disconnected">Disconnected from Server</div>}
        </div>
    );
};

export default App;
