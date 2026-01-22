import * as React from 'react';
import ReactMarkdown from 'react-markdown';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import remarkGfm from 'remark-gfm';
import { User, Bot, FileCode, Terminal } from 'lucide-react';
import { IMessage } from '../../server/core/types';

interface MessageBubbleProps {
    message: IMessage;
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({ message }) => {
    const isUser = message.role === 'user';
    const isTool = message.role === 'tool';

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
        return (
            <div className={`message-bubble tool`}>
                <div className="avatar tool-avatar">
                    <Terminal size={16} />
                </div>
                <div className="message-content">
                    <div className="tool-header">Tool Output</div>
                    <pre className="tool-output">{message.content}</pre>
                </div>
            </div>
        );
    }

    return (
        <div className={`message-bubble ${isUser ? 'user' : 'assistant'}`}>
            <div className={`avatar ${isUser ? 'user-avatar' : 'assistant-avatar'}`}>
                {isUser ? <User size={16} /> : <Bot size={16} />}
            </div>
            <div className="message-content">
                <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    components={components}
                >
                    {message.content || ''}
                </ReactMarkdown>
            </div>
        </div>
    );
};
