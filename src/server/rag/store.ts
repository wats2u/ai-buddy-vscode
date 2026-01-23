import fs from 'fs';
import path from 'path';

export interface IDocument {
    id: string;
    content: string;
    metadata: any;
    embedding: number[];
}

export class VectorStore {
    private documents: IDocument[] = [];
    private filePath: string;

    constructor(storagePath: string) {
        // Ensure directory exists
        if (!fs.existsSync(storagePath)) {
            fs.mkdirSync(storagePath, { recursive: true });
        }
        this.filePath = path.join(storagePath, 'knowledge_base.json');
        this.load();
    }

    private load() {
        if (fs.existsSync(this.filePath)) {
            try {
                const data = fs.readFileSync(this.filePath, 'utf-8');
                this.documents = JSON.parse(data);
                console.log(`Loaded ${this.documents.length} documents from vector store.`);
            } catch (error) {
                console.error('Failed to load vector store:', error);
                this.documents = [];
            }
        }
    }

    private save() {
        try {
            fs.writeFileSync(this.filePath, JSON.stringify(this.documents, null, 2));
        } catch (error) {
            console.error('Failed to save vector store:', error);
        }
    }

    public async addDocument(content: string, metadata: any, embedding: number[]) {
        const doc: IDocument = {
            id: Math.random().toString(36).substring(7),
            content,
            metadata,
            embedding
        };
        this.documents.push(doc);
        this.save();
        return doc.id;
    }

    public reset() {
        this.documents = [];
        this.save();
    }

    public search(queryEmbedding: number[], limit: number = 3): { doc: IDocument, score: number }[] {
        if (this.documents.length === 0) return [];

        const results = this.documents.map(doc => ({
            doc,
            score: this.cosineSimilarity(queryEmbedding, doc.embedding)
        }));

        // Sort by score descending
        results.sort((a, b) => b.score - a.score);

        return results.slice(0, limit);
    }

    private cosineSimilarity(vecA: number[], vecB: number[]): number {
        if (vecA.length !== vecB.length) return 0;

        let dotProduct = 0;
        let normA = 0;
        let normB = 0;

        for (let i = 0; i < vecA.length; i++) {
            dotProduct += vecA[i] * vecB[i];
            normA += vecA[i] * vecA[i];
            normB += vecB[i] * vecB[i];
        }

        if (normA === 0 || normB === 0) return 0;

        return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
    }

    public getCount(): number {
        return this.documents.length;
    }
}
