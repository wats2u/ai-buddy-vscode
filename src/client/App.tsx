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
    model: 'gpt-3.5-turbo'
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

        socket.on('connect', onConnect);
        socket.on('disconnect', onDisconnect);
        socket.on('history', onHistory);

        // If already connected when mounting
        if (socket.connected) {
            socket.emit('configure', config);
        }

        return () => {
            socket.off('connect', onConnect);
            socket.off('disconnect', onDisconnect);
            socket.off('history', onHistory);
        };
    }, []); // Run only on mount, but config update handles re-emit

    const handleSaveConfig = (newConfig: typeof DEFAULT_CONFIG) => {
        setConfig(newConfig);
        localStorage.setItem('ai_buddy_config', JSON.stringify(newConfig));
        socket.emit('configure', newConfig);
    };

    const sendMessage = (text: string) => {
        socket.emit('message', { text });
    };

    return (
        <div className="app-container">
            <ChatPanel
                messages={messages}
                onSendMessage={sendMessage}
                onOpenSettings={() => setIsSettingsOpen(true)}
            />

            <SettingsModal
                isOpen={isSettingsOpen}
                onClose={() => setIsSettingsOpen(false)}
                onSave={handleSaveConfig}
                currentConfig={config}
            />

            {!isConnected && <div className="status-bar disconnected">Disconnected from Server</div>}
        </div>
    );
};

export default App;
