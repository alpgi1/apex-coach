import { msg } from '../../i18n/language';
import * as Crypto from 'expo-crypto';
import { ChatConversation, ChatMessage } from '../../types/chat.types';
import type { SharingChoice } from '../api/aiApi';
import db from './database';

function create(title: string): ChatConversation {
    const now = new Date().toISOString();
    const id = Crypto.randomUUID();
    db.runSync(
        'INSERT INTO chat_conversations(id,title,createdAt,updatedAt) VALUES(?,?,?,?)',
        id,
        title,
        now,
        now,
    );
    return { id, title, createdAt: now, updatedAt: now };
}
export const createConversation = async (title = msg('Yeni sohbet')) => create(title);
export const getAllConversations = async () =>
    db.getAllSync<ChatConversation>('SELECT * FROM chat_conversations ORDER BY updatedAt DESC,rowid DESC');
export const updateConversationTitle = async (id: string, title: string) => {
    db.runSync(
        'UPDATE chat_conversations SET title=?,updatedAt=? WHERE id=?',
        title,
        new Date().toISOString(),
        id,
    );
};
export const deleteConversation = async (id: string) => {
    db.runSync('DELETE FROM chat_conversations WHERE id=?', id);
};
function insert(message: ChatMessage) {
    db.runSync(
        'INSERT INTO chat_messages(id,conversationId,role,content,timestamp) VALUES(?,?,?,?,?)',
        message.id,
        message.conversationId,
        message.role,
        message.content,
        message.timestamp,
    );
    db.runSync(
        'UPDATE chat_conversations SET updatedAt=? WHERE id=?',
        message.timestamp,
        message.conversationId,
    );
}
export const saveChatMessage = async (input: Omit<ChatMessage, 'id'>) => {
    const message = { ...input, id: Crypto.randomUUID() };
    db.withTransactionSync(() => insert(message));
    return message;
};
export const getConversationMessages = async (conversationId: string) => {
    // The insertion order remains stable even if the device clock changes.
    return db.getAllSync<ChatMessage>(
        'SELECT * FROM chat_messages WHERE conversationId=? ORDER BY rowid ASC',
        conversationId,
    );
};
export function pendingChoice(messageId: string): SharingChoice | undefined {
    const row = db.getFirstSync<{ approval: string }>(
        'SELECT approval FROM chat_pending WHERE messageId=?',
        messageId,
    );
    if (!row) return;
    const choice = JSON.parse(row.approval);
    if (
        typeof choice.history !== 'boolean' ||
        (choice.training &&
            (typeof choice.training.text !== 'string' || !/^[a-f0-9]{64}$/.test(choice.training.digest)))
    )
        throw new Error(msg('Paylaşım tercihi doğrulanamadı'));
    return choice;
}
// Both the prompt and original approval survive an app restart. A replay uses
// the original message UUID and asks for approval again before sending anything.
export function beginTurn(
    conversationId: string | null,
    content: string,
    choice: SharingChoice,
    retry?: ChatMessage,
) {
    let message!: ChatMessage;
    db.withTransactionSync(() => {
        const id = conversationId ?? create(content.slice(0, 40)).id;
        const last = db.getFirstSync<ChatMessage>(
            'SELECT * FROM chat_messages WHERE conversationId=? ORDER BY rowid DESC LIMIT 1',
            id,
        );
        if (retry) {
            if (!last || last.id !== retry.id || last.role !== 'user' || last.content !== content)
                throw new Error(msg('Sohbet değişti'));
            message = last;
            const previous = pendingChoice(last.id);
            if (
                previous &&
                (previous.history !== choice.history || previous.training?.digest !== choice.training?.digest)
            )
                throw new Error(msg('Paylaşım değişti'));
        } else {
            if (last?.role === 'user') throw new Error(msg('Yanıt bekleniyor'));
            message = {
                id: Crypto.randomUUID(),
                conversationId: id,
                role: 'user',
                content,
                timestamp: new Date().toISOString(),
            };
            insert(message);
            if (!last) db.runSync('UPDATE chat_conversations SET title=? WHERE id=?', content.slice(0, 40), id);
        }
        db.runSync('INSERT OR REPLACE INTO chat_pending VALUES(?,?)', message.id, JSON.stringify(choice));
    });
    return message;
}
export function finishTurn(prompt: ChatMessage, content: string) {
    if (typeof content !== 'string' || !content.trim() || content.length > 10000)
        throw new Error(msg('Geçersiz yanıt'));
    const answer: ChatMessage = {
        id: Crypto.randomUUID(),
        conversationId: prompt.conversationId,
        role: 'model',
        content,
        timestamp: new Date().toISOString(),
    };
    db.withTransactionSync(() => {
        if (
            !db.getFirstSync(
                'SELECT 1 FROM chat_pending p JOIN chat_messages m ON m.id=p.messageId WHERE p.messageId=? AND m.conversationId=?',
                prompt.id,
                prompt.conversationId,
            )
        )
            throw new Error(msg('Sohbet değişti'));
        db.runSync('DELETE FROM chat_pending WHERE messageId=?', prompt.id);
        insert(answer);
    });
    return answer;
}
