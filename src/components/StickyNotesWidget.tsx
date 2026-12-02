import React, { useState } from 'react';
import { User } from 'firebase/auth';
import { useFirestore } from '../hooks/useFirestore';
import { Client, StickyNote } from '../types';
import { StickyNote as NoteIcon, Plus, Trash2, Edit3, Search, Pin, User as UserIcon, Tag, Check, X } from 'lucide-react';

interface StickyNotesWidgetProps {
  user: User | null;
  clients: Client[];
}

const COLOR_MAP: Record<StickyNote['color'], { bg: string; border: string; text: string; pin: string; dot: string }> = {
  yellow: {
    bg: 'bg-bg-surface',
    border: 'border-border-default hover:border-border-strong',
    text: 'text-text-primary',
    pin: 'text-text-secondary',
    dot: 'bg-text-secondary'
  },
  blue: {
    bg: 'bg-bg-surface',
    border: 'border-border-default hover:border-border-strong',
    text: 'text-text-primary',
    pin: 'text-text-primary',
    dot: 'bg-text-primary'
  },
  green: {
    bg: 'bg-bg-surface-raised',
    border: 'border-border-default hover:border-border-strong',
    text: 'text-text-primary',
    pin: 'text-text-secondary',
    dot: 'bg-border-default'
  },
  pink: {
    bg: 'bg-bg-surface',
    border: 'border-border-default hover:border-border-strong',
    text: 'text-text-primary',
    pin: 'text-text-secondary',
    dot: 'bg-text-secondary'
  },
  purple: {
    bg: 'bg-bg-app',
    border: 'border-border-default hover:border-border-strong',
    text: 'text-text-primary',
    pin: 'text-text-primary',
    dot: 'bg-text-primary'
  }
};

function generateUUID() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'note_' + Math.random().toString(36).substring(2, 9) + '_' + Date.now();
}

export default function StickyNotesWidget({ user, clients }: StickyNotesWidgetProps) {
  const { data: notes, loading, addOrUpdateItem, removeItem } = useFirestore<StickyNote>('notes', user?.uid);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [selectedClientFilter, setSelectedClientFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [formData, setFormData] = useState<{
    clientId: string;
    content: string;
    color: StickyNote['color'];
  }>({
    clientId: 'general',
    content: '',
    color: 'yellow'
  });

  const handleOpenAdd = () => {
    setEditingNoteId(null);
    setFormData({
      clientId: 'general',
      content: '',
      color: 'yellow'
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (note: StickyNote) => {
    setEditingNoteId(note.id);
    setFormData({
      clientId: note.clientId || 'general',
      content: note.content,
      color: note.color || 'yellow'
    });
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingNoteId(null);
    setFormData({
      clientId: 'general',
      content: '',
      color: 'yellow'
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.content.trim()) {
      alert("Note content cannot be empty.");
      return;
    }

    try {
      if (editingNoteId) {
        const existing = notes.find(n => n.id === editingNoteId);
        if (existing) {
          const updatedNote: StickyNote = {
            ...existing,
            clientId: formData.clientId,
            content: formData.content.trim(),
            color: formData.color,
            updatedAt: Date.now()
          };
          await addOrUpdateItem(updatedNote);
        }
      } else {
        const newNote: StickyNote = {
          id: generateUUID(),
          clientId: formData.clientId,
          content: formData.content.trim(),
          color: formData.color,
          createdAt: Date.now()
        };
        await addOrUpdateItem(newNote);
      }

      handleCloseModal();
    } catch (err: any) {
      console.error("Error saving sticky note:", err);
      alert("Failed to save sticky note: " + (err?.message || String(err)));
    }
  };

  const handleDelete = async (id: string) => {
    if (confirm("Are you sure you want to delete this sticky note?")) {
      try {
        await removeItem(id);
      } catch (err: any) {
        console.error("Error deleting note:", err);
        alert("Failed to delete note: " + (err?.message || String(err)));
      }
    }
  };

  const filteredNotes = notes.filter(note => {
    const matchesClient = selectedClientFilter === 'ALL' 
      ? true 
      : selectedClientFilter === 'GENERAL'
        ? note.clientId === 'general' || !note.clientId
        : note.clientId === selectedClientFilter;

    const matchesSearch = searchQuery.trim() === '' || 
      note.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
      clients.find(c => c.id === note.clientId)?.name.toLowerCase().includes(searchQuery.toLowerCase());

    return matchesClient && matchesSearch;
  }).sort((a, b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt));

  return (
    <div className="bg-bg-surface-raised rounded-lg border border-border-default p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-bg-surface border border-border-default text-text-secondary rounded-lg">
            <NoteIcon size={20} strokeWidth={1.5} />
          </div>
          <div>
            <h3 className="text-lg font-bold text-text-primary tracking-tight flex items-center gap-2">
              Sticky Notes
              <span className="text-xs font-medium px-2 py-0.5 bg-bg-surface border border-border-default text-text-secondary rounded-full">
                {notes.length}
              </span>
            </h3>
            <p className="text-xs text-text-secondary">Quick temporary snippets and notes for your clients.</p>
          </div>
        </div>

        <button
          onClick={handleOpenAdd}
          className="flex items-center justify-center gap-1.5 px-4 h-10 bg-btn-primary-bg hover:bg-btn-primary-hover text-btn-primary-fg rounded-lg text-xs font-semibold transition-colors duration-150 cursor-pointer border-0"
        >
          <Plus size={16} strokeWidth={1.5} /> Add Note
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center gap-3 bg-bg-surface p-3 rounded-lg border border-border-default">
        <div className="relative flex-1 w-full">
          <Search size={15} strokeWidth={1.5} className="absolute left-3 top-3 text-text-secondary" />
          <input
            type="text"
            placeholder="Search notes or clients..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-10 pl-9 pr-3 bg-input-bg border border-input-border rounded-lg text-xs text-input-fg placeholder:text-input-placeholder focus:border-input-border-focus"
          />
        </div>

        <div className="w-full sm:w-56">
          <select
            value={selectedClientFilter}
            onChange={(e) => setSelectedClientFilter(e.target.value)}
            className="w-full h-10 px-3 bg-input-bg border border-input-border rounded-lg text-xs font-medium text-input-fg focus:border-input-border-focus"
          >
            <option value="ALL">All Clients & Notes</option>
            <option value="GENERAL">General Snippets Only</option>
            {clients.map(c => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Sticky Notes Grid */}
      {loading ? (
        <div className="py-12 flex flex-col items-center justify-center gap-2 select-none">
          <div className="w-5 h-5 rounded-full border-2 border-text-primary border-t-transparent animate-spin" />
          <span className="text-xs text-text-secondary">Loading sticky notes...</span>
        </div>
      ) : filteredNotes.length === 0 ? (
        <div className="py-12 border border-dashed border-border-default rounded-lg text-center space-y-2">
          <div className="w-10 h-10 mx-auto rounded-full bg-bg-surface border border-border-default flex items-center justify-center text-text-secondary">
            <Pin size={20} strokeWidth={1.5} />
          </div>
          <p className="text-xs font-semibold text-text-primary">No sticky notes found</p>
          <p className="text-xs text-text-secondary max-w-sm mx-auto">
            {searchQuery || selectedClientFilter !== 'ALL'
              ? 'Try clearing your search filters to view existing notes.'
              : 'Create a quick sticky note to record client guidelines, feedback, or temporary snippets.'}
          </p>
          <button
            onClick={handleOpenAdd}
            className="mt-2 inline-flex items-center gap-1 px-4 py-2 bg-btn-primary-bg hover:bg-btn-primary-hover text-btn-primary-fg text-xs font-semibold rounded-lg transition-colors duration-150 cursor-pointer border-0"
          >
            <Plus size={14} strokeWidth={1.5} /> Create First Note
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredNotes.map((note) => {
            const client = clients.find(c => c.id === note.clientId);
            const style = COLOR_MAP[note.color || 'yellow'];

            return (
              <div
                key={note.id}
                className={`relative p-5 rounded-lg border ${style.bg} ${style.border} ${style.text} transition-colors duration-150 flex flex-col justify-between min-h-[170px] group`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Pin size={14} strokeWidth={1.5} className={`${style.pin} rotate-45 shrink-0`} />
                      <span
                        className="text-xs font-bold uppercase tracking-wider text-text-primary truncate bg-transparent"
                      >
                        {client ? client.name : 'General Note'}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => handleOpenEdit(note)}
                        className="p-1.5 rounded-lg hover:bg-pill-hover-bg text-pill-inactive-fg hover:text-pill-hover-fg transition-colors duration-150 cursor-pointer bg-transparent border-0"
                        title="Edit note"
                      >
                        <Edit3 size={14} strokeWidth={1.5} />
                      </button>
                      <button
                        onClick={() => handleDelete(note.id)}
                        className="p-1.5 rounded-lg hover:bg-pill-hover-bg text-pill-inactive-fg hover:text-pill-hover-fg transition-colors duration-150 cursor-pointer bg-transparent border-0"
                        title="Delete note"
                      >
                        <Trash2 size={14} strokeWidth={1.5} />
                      </button>
                    </div>
                  </div>

                  <p className="text-xs leading-relaxed whitespace-pre-wrap font-medium">
                    {note.content}
                  </p>
                </div>

                <div className="pt-3 border-t border-border-default flex items-center justify-between text-xs text-text-secondary mt-3">
                  <span>
                    {new Date(note.createdAt).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric'
                    })}
                  </span>
                  <div className="flex items-center gap-1">
                    <span className={`w-2 h-2 rounded-full ${style.dot}`}></span>
                    <span className="capitalize">{note.color}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add/Edit Modal */}
      {isModalOpen && (
        <div
          onClick={handleCloseModal}
          className="fixed inset-0 bg-bg-app flex items-center justify-center p-4 z-50 cursor-pointer select-none"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-bg-surface-raised rounded-xl max-w-lg w-full p-6 border border-border-default text-text-primary space-y-5 cursor-default"
          >
            <div className="flex items-center justify-between border-b border-border-default pb-4">
              <h3 className="text-base font-bold text-text-primary flex items-center gap-2">
                <Pin size={18} strokeWidth={1.5} className="text-text-primary" />
                {editingNoteId ? 'Edit Sticky Note' : 'Create New Sticky Note'}
              </h3>
              <button
                onClick={handleCloseModal}
                className="p-1.5 text-pill-inactive-fg hover:text-pill-hover-fg rounded-lg hover:bg-pill-hover-bg transition-colors duration-150 cursor-pointer border-0 bg-transparent"
              >
                <X size={18} strokeWidth={1.5} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1">
                <label className="text-sm font-semibold text-text-primary">Client Association</label>
                <select
                  value={formData.clientId}
                  onChange={(e) => setFormData({ ...formData, clientId: e.target.value })}
                  className="w-full h-10 px-3 bg-input-bg text-input-fg border border-input-border rounded-lg text-sm font-medium focus:border-input-border-focus"
                >
                  <option value="general">General / Quick Snippet (No Client)</option>
                  {clients.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-sm font-semibold text-text-primary">Note Content <span className="text-accent-critical-critical" aria-hidden="true">*</span></label>
                <textarea
                  rows={4}
                  value={formData.content}
                  onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                  placeholder="e.g., Client prefers energetic transition effects, 9:16 aspect ratio, and background music at -18dB..."
                  className="w-full px-3 py-2.5 bg-input-bg text-input-fg placeholder:text-input-placeholder border border-input-border rounded-lg text-sm font-normal focus:border-input-border-focus resize-y"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-text-primary">Surface Tone</label>
                <div className="flex items-center gap-2">
                  {(['yellow', 'blue', 'green', 'pink', 'purple'] as StickyNote['color'][]).map((color) => {
                    const style = COLOR_MAP[color];
                    const isSelected = formData.color === color;

                    return (
                      <button
                        key={color}
                        type="button"
                        onClick={() => setFormData({ ...formData, color })}
                        className={`w-8 h-8 rounded-full border flex items-center justify-center transition-colors duration-150 ${style.bg} ${
                          isSelected ? 'border-border-strong' : 'border-border-default'
                        } cursor-pointer`}
                        title={color}
                      >
                        {isSelected && <Check size={14} strokeWidth={2} className="text-text-primary" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-border-default">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="px-4 h-10 text-xs font-semibold text-pill-inactive-fg hover:text-pill-hover-fg hover:bg-pill-hover-bg rounded-lg transition-colors duration-150 cursor-pointer border-0 bg-transparent"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 h-10 bg-btn-primary-bg hover:bg-btn-primary-hover text-btn-primary-fg rounded-lg text-xs font-semibold transition-colors duration-150 cursor-pointer border-0"
                >
                  {editingNoteId ? 'Update Note' : 'Save Sticky Note'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
