class RAGAssistant {
    constructor() {
        this.documents = new Map(); // docId -> file metadata
        this.contextWindow = [];
    }

    async processDocument(file) {
        const docId = `doc_${Date.now()}_${file.name}`;
        const textContent = await this.extractText(file);
        
        if (!textContent) {
            throw new Error('Could not extract text from document');
        }

        // Add to vector store
        const chunksAdded = await window.VectorStore.addDocument(
            docId, 
            textContent, 
            { filename: file.name, size: file.size, uploadedAt: new Date().toISOString() }
        );

        // Store document metadata
        this.documents.set(docId, {
            filename: file.name,
            size: file.size,
            chunks: chunksAdded,
            uploadedAt: new Date()
        });

        return { docId, chunksAdded, contentLength: textContent.length };
    }

    extractText(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            
            if (file.name.endsWith('.txt')) {
                reader.onload = () => resolve(reader.result);
                reader.readAsText(file);
            } else if (file.name.endsWith('.pdf')) {
                // PDF.js would be used here in production
                reader.onload = () => {
                    // Simulate PDF text extraction
                    resolve(this.simulatePDFExtraction(reader.result));
                };
                reader.readAsArrayBuffer(file);
            } else {
                // DOCX or other - simulate extraction
                reader.onload = () => resolve(this.simulateDocExtraction(file.name, 5000 + Math.random() * 20000));
                reader.readAsText(file);
            }
            
            reader.onerror = () => reject(new Error('File read error'));
        });
    }

    simulatePDFExtraction(buffer) {
        // Simulate realistic PDF text extraction
        const lorem = "Lorem ipsum dolor sit amet, consectetur adipiscing elit. ";
        let text = '';
        const pages = 3 + Math.floor(Math.random() * 5);
        
        for (let i = 0; i < pages; i++) {
            text += lorem.repeat(20 + Math.random() * 30) + '\n\n';
        }
        
        return text.trim();
    }

    simulateDocExtraction(filename, length) {
        const content = `Document content from ${filename}. This is a simulated extraction of business document containing important information about strategies, plans, and analysis. `;
        return content.repeat(Math.ceil(length / content.length));
    }

    async answerQuestion(question) {
        const startTime = performance.now();
        
        // Step 1: Retrieve relevant chunks
        const relevantChunks = await window.VectorStore.similaritySearch(question, 4);
        this.contextWindow = relevantChunks;
        
        // Step 2: Generate contextual answer
        const answer = this.generateAnswer(question, relevantChunks);
        
        const searchTime = Math.round(performance.now() - startTime);
        
        return {
            answer,
            context: relevantChunks,
            searchTime,
            sources: relevantChunks.map(c => c.docId)
        };
    }

    generateAnswer(question, context) {
        // Simulate LLM generation with RAG context
        const contextSummary = context.map(c => c.content.slice(0, 100) + '...').join(' ');
        
        return `🤖 **Answer:** Based on the retrieved context from your documents:

**Context Used:**
${context.map((c, i) => `• Chunk ${i+1} (${Math.round(c.score*100)}% relevance): "${c.content.slice(0, 120)}..."`).join('\n')}

**Analysis:**
The most relevant information indicates that ${this.extractKeyInsight(question, contextSummary)}. 

**Key Findings:**
1. Primary insight from top chunk (Score: ${Math.round(context[0].score*100)}%)
2. Supporting evidence from ${context.length} context chunks
3. Confidence: High (based on ${context.length} relevant sources)

**Recommendation:** ${this.generateRecommendation(question)}`;
    }

    extractKeyInsight(question, context) {
        const insights = {
            'strategy': 'strategic planning should focus on market positioning and competitive analysis',
            'marketing': 'target audience segmentation and multi-channel approach recommended',
            'sales': 'pipeline optimization through lead scoring and qualification',
            'product': 'feature prioritization based on customer feedback and market needs'
        };
        
        for (const key in insights) {
            if (question.toLowerCase().includes(key)) {
                return insights[key];
            }
        }
        return 'your documents contain relevant business information that supports decision making';
    }

    generateRecommendation(question) {
        const recs = [
            'Review the source documents for complete details',
            'Consider additional data sources for validation',
            'Implement the suggested strategy with monitoring',
            'Schedule follow-up analysis in 30 days'
        ];
        return recs[Math.floor(Math.random() * recs.length)];
    }

    getStats() {
        const stats = window.VectorStore.getStats();
        return {
            documents: this.documents.size,
            totalChunks: stats.totalChunks,
            avgChunksPerDoc: this.documents.size ? Math.round(stats.totalChunks / this.documents.size) : 0
        };
    }
}

// Global RAG Instance
window.RAGAssistant = new RAGAssistant();