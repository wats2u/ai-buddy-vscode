import * as React from 'react';
import ReactMarkdown from 'react-markdown';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import remarkGfm from 'remark-gfm';
import { User, Bot, FileCode, Terminal, BrainCircuit } from 'lucide-react'; // Added BrainCircuit
import { IMessage } from '../../server/core/types';

interface MessageBubbleProps {
    message: IMessage;
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({ message }) => {
    const isUser = message.role === 'user';
    const isTool = message.role === 'tool';
    const isSystem = message.role === 'system';

    // Custom renderer for code blocks
    const components = {
        code({ node, inline, className, children, ...props }: any) {
            const match = /language-(\w+)/.exec(className || '');
            return !inline && match ? (
                <div className="code-block-container">
                    <div className="code-header">
                        <FileCode size={14} />
                        <span>{match[1]}</span>
                    </div>
                    <SyntaxHighlighter
                        style={vscDarkPlus as any}
                        language={match[1]}
                        PreTag="div"
                        {...props}
                    >
                        {String(children).replace(/\n$/, '')}
                    </SyntaxHighlighter>
                </div>
            ) : (
                <code className={className} {...props}>
                    {children}
                </code>
            );
        }
    };

    if (isTool) {
        // Collapsible Tool Output
        const toolName = message.name || 'Tool Output';
        return (
            <div className={`message-bubble tool`}>
                <div className="avatar tool-avatar">
                    <Terminal size={16} />
                </div>
                <div className="message-content" style={{ width: '100%' }}>
                    <details open={false}>
                        <summary style={{ cursor: 'pointer', fontWeight: 'bold', display: 'flex', alignItems: 'center' }}>
                            <span style={{ color: '#4fc3f7' }}>{toolName}</span>
                            <span style={{ fontSize: '0.8em', marginLeft: '10px', color: '#888', fontWeight: 'normal' }}>
                                (Click to expand result)
                            </span>
                        </summary>
                        <pre className="tool-output" style={{ marginTop: '10px' }}>{message.content}</pre>
                    </details>
                </div>
            </div>
        );
    }

    // Process Assistant Messages (Text + Tool Calls)
    let contentToRender = message.content || '';
    let thoughtContent: string | null = null;
    let toolCallsToRender: any[] = [];

    if (!isUser) {
        // Extract Thoughts
        if (contentToRender && contentToRender.includes('<think>')) {
            const thinkMatch = contentToRender.match(/<think>([\s\S]*?)<\/think>/);
            if (thinkMatch) {
                thoughtContent = thinkMatch[1].trim();
                contentToRender = contentToRender.replace(/<think>[\s\S]*?<\/think>/, '').trim();
            }
        }

        // Extract Tool Calls
        if (message.tool_calls && message.tool_calls.length > 0) {
            toolCallsToRender = message.tool_calls;
        }
    }

    return (
        <div className={`message-bubble ${isUser ? 'user' : 'assistant'}`}>
            <div className={`avatar ${isUser ? 'user-avatar' : 'assistant-avatar'}`}>
                {isUser ? <User size={16} /> : <Bot size={16} />}
            </div>
            <div className="message-content" style={{ width: '100%' }}>
                {/* Render Thought Block if present */}
                {thoughtContent && (
                    <details className="thinking-block" open={false} style={{ marginBottom: '1rem', borderLeft: '3px solid #666', paddingLeft: '1rem' }}>
                        <summary style={{ cursor: 'pointer', color: '#888', display: 'flex', alignItems: 'center', fontSize: '0.9em' }}>
                            <BrainCircuit size={14} style={{ marginRight: '6px' }} />
                            Thought Process
                        </summary>
                        <div style={{ color: '#aaa', fontSize: '0.9em', marginTop: '0.5rem', whiteSpace: 'pre-wrap' }}>
                            {thoughtContent}
                        </div>
                    </details>
                )}

                {/* Render Text Content */}
                {contentToRender && (
                    <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        components={components}
                    >
                        {contentToRender}
                    </ReactMarkdown>
                )}

                {/* Render Tool Calls */}
                {toolCallsToRender.length > 0 && (
                    <div className="tool-calls-container" style={{ marginTop: contentToRender ? '10px' : '0' }}>
                        {toolCallsToRender.map((toolCall: any, idx) => (
                            <div key={idx} style={{
                                backgroundColor: 'rgba(79, 195, 247, 0.1)',
                                border: '1px solid #4fc3f7',
                                borderRadius: '6px',
                                padding: '10px',
                                marginBottom: '8px',
                                fontSize: '0.9em'
                            }}>
                                <div style={{ display: 'flex', alignItems: 'center', fontWeight: 'bold', color: '#4fc3f7', marginBottom: '5px' }}>
                                    <Terminal size={14} style={{ marginRight: '6px' }} />
                                    Executing: {toolCall.function.name}
                                </div>
                                <div style={{ fontFamily: 'monospace', whiteSpace: 'pre-wrap', color: '#ccc', fontSize: '0.85em' }}>
                                    {toolCall.function.arguments}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};
