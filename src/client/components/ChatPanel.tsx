import * as React from 'react';
import { Settings, PlusCircle, MessageSquare } from 'lucide-react';
import { IMessage } from '../../server/core/types';
import { MessageBubble } from './MessageBubble';

interface ChatPanelProps {
    messages: IMessage[];
    onSendMessage: (text: string) => void;
    onOpenSettings: () => void;
    onNewChat: () => void;
}

export const ChatPanel: React.FC<ChatPanelProps> = ({ messages, onSendMessage, onOpenSettings, onNewChat }) => {
    const [inputValue, setInputValue] = React.useState('');
    const [isLoading, setIsLoading] = React.useState(false);

    const messagesEndRef = React.useRef<HTMLDivElement>(null);

    // Watch for new messages to clear loading state (simple heuristic)
    React.useEffect(() => {
        if (messages.length > 0 && messages[messages.length - 1].role !== 'user') {
            setIsLoading(false);
        }
    }, [messages]);

    // Auto-scroll to bottom
    React.useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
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
            {/* Header */}
            <header className="chat-header" style={{
                display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
                padding: '10px 20px', borderBottom: '1px solid #333', backgroundColor: '#1e1e1e'
            }}>
                <div style={{ display: 'flex', alignItems: 'center', fontWeight: 'bold', fontSize: '1.2em' }}>
                    <MessageSquare size={20} style={{ marginRight: '8px', color: '#007acc' }} />
                    AI Buddy
                </div>
                <div style={{ display: 'flex', gap: '10px' }}>
                    <button onClick={onNewChat} className="icon-button" title="New Chat" style={{ color: '#4caf50' }}>
                        <PlusCircle size={20} />
                    </button>
                    <button onClick={onOpenSettings} className="icon-button" title="Settings">
                        <Settings size={20} />
                    </button>
                </div>
            </header>
            <div className="message-list">
                {messages.length === 0 && (
                    <div style={{ padding: '2rem', textAlign: 'center', color: '#666', marginTop: '20%' }}>
                        <h3>Welcome to AI Buddy</h3>
                        <p>Detailed, Agentic, Local.</p>
                        <p>Ask AI Buddy to help you with your tasks.</p>
                        <p>I have tools to help with: searching the web, Redmine, LogSearch, BRM, ActiveDirectory, Local Knowledge <i>RAG</i>, and can even execute PowerShell commands!</p>
                        <p>Chain together tools to solve complex problems. e.g. Get all the computers mentioned in ticket 12345, look them up in BRM, and check logsearch for errors on them. If you find any errors search the web for a solution. Then post your findings back to the ticket.</p>
                        <p style={{ fontSize: '0.9em', marginTop: '10px' }}>
                            Configure your LLM, API keys, and RAG in <Settings size={12} style={{ display: 'inline' }} /> Settings.
                        </p>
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
                <div ref={messagesEndRef} />
            </div>

            <div className="input-area">
                <textarea
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Ask AI Buddy (e.g., 'Search Redmine for...' or 'What is the status of ticket 12345?' or 'Get my tickets')"
                    rows={1}
                />
                <button onClick={handleSend} disabled={isLoading || !inputValue.trim()}>
                    Send
                </button>
            </div>
        </div>
    );
};
