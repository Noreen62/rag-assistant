document.addEventListener('DOMContentLoaded', function() {
    // Elements
    const uploadArea = document.getElementById('upload-area');
    const fileInput = document.getElementById('file-input');
    const browseBtn = document.getElementById('browse-files');
    const questionInput = document.getElementById('question-input');
    const askBtn = document.getElementById('ask-btn');
    const vectorSearch = document.getElementById('vector-search');

    // Drag & Drop
    setupDragDrop();
    
    // Event Listeners
    browseBtn.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', handleFiles);
    askBtn.addEventListener('click', askQuestion);
    questionInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') askQuestion();
    });
    vectorSearch.addEventListener('input', searchVectors);
    document.getElementById('clear-search').addEventListener('click', clearVectorSearch);

    updateStats();

    function setupDragDrop() {
        ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
            uploadArea.addEventListener(eventName, preventDefaults, false);
        });

        ['dragenter', 'dragover'].forEach(eventName => {
            uploadArea.addEventListener(eventName, highlight, false);
        });

        ['dragleave', 'drop'].forEach(eventName => {
            uploadArea.addEventListener(eventName, unhighlight, false);
        });

        uploadArea.addEventListener('drop', handleDrop, false);
    }

    function preventDefaults(e) {
        e.preventDefault();
        e.stopPropagation();
    }

    function highlight(e) {
        uploadArea.classList.add('dragover');
    }

    function unhighlight(e) {
        uploadArea.classList.remove('dragover');
    }

    async function handleDrop(e) {
        const files = e.dataTransfer.files;
        await processFiles(files);
    }

    async function handleFiles(e) {
        await processFiles(fileInput.files);
    }

    async function processFiles(files) {
        if (!files.length) return;

        for (let file of Array.from(files)) {
            try {
                await uploadDocument(file);
            } catch (error) {
                console.error('Upload failed:', error);
            }
        }
        
        updateStats();
        updateVectorList();
    }

    async function uploadDocument(file) {
        showModal('Processing Document', `Extracting text from ${file.name}...`, 0);
        
        const fileId = `file_${Date.now()}`;
        addFileToUI(fileId, file.name);
        
        try {
            const result = await window.RAGAssistant.processDocument(file);
            
            updateFileUI(fileId, 'completed', result.chunksAdded);
            showModal('Success!', `Added ${result.chunksAdded} chunks from ${file.name}`, 100);
            
        } catch (error) {
            updateFileUI(fileId, 'error', 0);
            showModal('Error', `Failed to process ${file.name}: ${error.message}`, 0);
        }
    }

    async function askQuestion() {
        const question = questionInput.value.trim();
        if (!question) return;

        if (window.VectorStore.chunks.length === 0) {
            addMessage('assistant', '⚠️ Please upload documents first to enable contextual search.');
            return;
        }

        addMessage('user', question);
        questionInput.value = '';
        askBtn.disabled = true;
        askBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';

        try {
            const response = await window.RAGAssistant.answerQuestion(question);
            addMessage('assistant', response.answer);
            showContext(response.context);
            
            document.getElementById('search-time').textContent = `${response.searchTime}ms`;
        } catch (error) {
            addMessage('assistant', `❌ Error: ${error.message}`);
        } finally {
            askBtn.disabled = false;
            askBtn.innerHTML = '<i class="fas fa-paper-plane"></i>';
        }
    }

    function searchVectors() {
        const query = vectorSearch.value;
        const results = window.VectorStore.searchChunks(query);
        updateVectorList(results);
    }

    function clearVectorSearch() {
        vectorSearch.value = '';
        updateVectorList();
    }

    function addMessage(sender, content) {
        const messages = document.getElementById('chat-messages');
        const messageClass = sender === 'user' ? 'user' : 'assistant';
        messages.innerHTML += `<div class="message ${messageClass}">${content}</div>`;
        messages.scrollTop = messages.scrollHeight;
    }

    function showContext(context) {
        const contextHtml = context.map((chunk, i) => 
            `<div class="message context">
                <strong>Context ${i+1} (${Math.round(chunk.score*100)}%):</strong><br>
                ${chunk.content.slice(0, 200)}${chunk.content.length > 200 ? '...' : ''}
            </div>`
        ).join('');
        
        document.getElementById('chat-context').innerHTML = contextHtml;
    }

    function addFileToUI(id, filename) {
        const container = document.getElementById('uploaded-files');
        container.innerHTML += `
            <div class="file-item processing" data-id="${id}">
                <span><i class="fas fa-file"></i> ${filename}</span>
                <div>
                    <span class="chunk-count">Processing...</span>
                    <button class="file-remove" onclick="removeFile('${id}')">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
            </div>
        `;
    }

    function updateFileUI(id, status, chunks = 0) {
        const item = document.querySelector(`[data-id="${id}"]`);
        const countSpan = item.querySelector('.chunk-count');
        
        if (status === 'completed') {
            item.className = 'file-item';
            countSpan.textContent = `${chunks} chunks`;
        } else if (status === 'error') {
            item.className = 'file-item error';
            countSpan.textContent = 'Failed';
        }
    }

    window.removeFile = function(id) {
        // Remove from UI
        const item = document.querySelector(`[data-id="${id}"]`);
        item.remove();
        
        // TODO: Remove from vector store
        updateStats();
    }

    function updateVectorList(chunks = null) {
        const container = document.getElementById('vector-list');
        const list = chunks || window.VectorStore.chunks.slice(-10);
        
        container.innerHTML = list.map(chunk => `
            <div class="chunk-item" title="${chunk.content}">
                <strong>${chunk.docId}</strong><br>
                <small>${chunk.content.slice(0, 100)}...</small><br>
                <span class="similarity">Score: ${Math.round(chunk.score*100)}%</span>
            </div>
        `).join('');
        
        document.getElementById('total-chunks').textContent = window.VectorStore.getStats().totalChunks;
    }

    function updateStats() {
        const stats = window.RAGAssistant.getStats();
        document.getElementById('doc-count').textContent = stats.documents;
        document.getElementById('vector-count').textContent = stats.totalChunks;
    }

    function showModal(title, message, progress) {
        const modal = document.getElementById('processing-modal');
        document.getElementById('modal-title').textContent = title;
        document.getElementById('modal-message').textContent = message;
        document.getElementById('progress-fill').style.width = progress + '%';
        modal.style.display = 'block';
        
        if (progress === 100) {
            setTimeout(() => modal.style.display = 'none', 1500);
        }
    }

    // Initial vector list
    updateVectorList();
});