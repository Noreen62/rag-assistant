// In-memory Vector Store with Similarity Search
class VectorStore {
    constructor() {
        this.chunks = [];
        this.embeddings = new Map(); // chunkId -> vector
        this.metadata = new Map();   // chunkId -> metadata
    }

    async addDocument(docId, content, metadata = {}) {
        // Split document into chunks
        const chunks = this.chunkDocument(content);
        
        for (let i = 0; i < chunks.length; i++) {
            const chunkId = `${docId}_${i}`;
            const vector = this.generateEmbedding(chunks[i]);
            
            this.chunks.push({
                id: chunkId,
                content: chunks[i],
                docId,
                score: 0
            });
            
            this.embeddings.set(chunkId, vector);
            this.metadata.set(chunkId, { ...metadata, chunkIndex: i });
        }
        
        return chunks.length;
    }

    chunkDocument(content, chunkSize = 500, overlap = 50) {
        const words = content.split(/\s+/);
        const chunks = [];
        
        for (let i = 0; i < words.length; i += chunkSize - overlap) {
            const chunk = words.slice(i, i + chunkSize).join(' ');
            if (chunk.length > 20) {
                chunks.push(chunk);
            }
        }
        
        return chunks;
    }

    generateEmbedding(text) {
        // Simulate 384-dimensional embedding (OpenAI text-embedding-ada-002 style)
        return Array.from({length: 384}, () => 
            (Math.random() - 0.5) * 2
        );
    }

    async similaritySearch(query, k = 5) {
        const queryVector = this.generateEmbedding(query);
        const results = [];
        
        for (const chunk of this.chunks) {
            const similarity = this.cosineSimilarity(queryVector, this.embeddings.get(chunk.id));
            chunk.score = similarity;
            results.push(chunk);
        }
        
        // Sort by similarity score and return top K
        return results
            .sort((a, b) => b.score - a.score)
            .slice(0, k);
    }

    cosineSimilarity(vecA, vecB) {
        const dotProduct = vecA.reduce((sum, a, i) => sum + a * vecB[i], 0);
        const magA = Math.sqrt(vecA.reduce((sum, a) => sum + a * a, 0));
        const magB = Math.sqrt(vecB.reduce((sum, b) => sum + b * b, 0));
        return dotProduct / (magA * magB);
    }

    getStats() {
        return {
            totalChunks: this.chunks.length,
            documents: [...new Set(this.chunks.map(c => c.docId))].length
        };
    }

    clear() {
        this.chunks = [];
        this.embeddings.clear();
        this.metadata.clear();
    }

    searchChunks(query) {
        return this.chunks
            .filter(chunk => chunk.content.toLowerCase().includes(query.toLowerCase()))
            .sort((a, b) => b.score - a.score)
            .slice(0, 10);
    }
}

// Global Vector Store Instance
window.VectorStore = new VectorStore();