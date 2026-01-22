import * as React from 'react';
import { Settings } from 'lucide-react';
import { IMessage } from '../../server/core/types';
import { MessageBubble } from './MessageBubble';

interface ChatPanelProps {
    messages: IMessage[];
    onSendMessage: (text: string) => void;
    onOpenSettings: () => void;
}

export const ChatPanel: React.FC<ChatPanelProps> = ({ messages, onSendMessage, onOpenSettings }) => {
    const [inputValue, setInputValue] = React.useState('');
    const [isLoading, setIsLoading] = React.useState(false);

    // Watch for new messages to clear loading state (simple heuristic)
    React.useEffect(() => {
        if (messages.length > 0 && messages[messages.length - 1].role !== 'user') {
            setIsLoading(false);
        }
    }, [messages]);

    const handleSend = () => {
        if (!inputValue.trim()) return;
        onSendMessage(inputValue);
        setInputValue('');
        setIsLoading(true);
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    return (
        <div className="chat-container">
            <div className="message-list">
                {messages.length === 0 && (
                    <div style={{ padding: '2rem', textAlign: 'center', color: '#666' }}>
                        <h3>Welcome to AI Buddy</h3>
                        <p>Configure your model settings or start chatting below.</p>
                        <button onClick={onOpenSettings} style={{ marginTop: '1rem', width: 'auto', margin: '1rem auto' }}>
                            <Settings size={16} style={{ marginRight: '6px' }} /> Configure
                        </button>
                    </div>
                )}
                {messages.map((msg, idx) => (
                    <MessageBubble key={idx} message={msg} />
                ))}
                {isLoading && (
                    <div className="loading-indicator">
                        <div className="dot"></div>
                        <div className="dot"></div>
                        <div className="dot"></div>
                    </div>
                )}
            </div>
            <div className="input-area">
                <button onClick={onOpenSettings} className="icon-button" title="Settings">
                    <Settings size={20} />
                </button>
                <textarea
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Ask AI Buddy..."
                    rows={1}
                />
                <button onClick={handleSend} disabled={isLoading || !inputValue.trim()}>
                    Send
                </button>
            </div>
        </div>
    );
};
