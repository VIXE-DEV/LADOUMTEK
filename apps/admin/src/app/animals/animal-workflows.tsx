'use client';

import type {
  AnimalPhotoRecord,
  AnimalRecord,
  AnimalTransferRecord,
  SheepfoldRecord,
} from '@ladoumtek/shared';
import { FormEvent, useEffect, useState } from 'react';
import Image from 'next/image';
import { apiRequest } from '../../lib/api';

const MAX_ACTIVE_PHOTOS = 12;
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const API_ORIGIN = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Une erreur est survenue.';
}

function AnimalWorkflows({
  animal,
  sheepfolds,
  onAnimalChanged,
}: {
  animal: AnimalRecord;
  sheepfolds: SheepfoldRecord[];
  onAnimalChanged: () => Promise<void>;
}) {
  const [photos, setPhotos] = useState<AnimalPhotoRecord[]>([]);
  const [transfers, setTransfers] = useState<AnimalTransferRecord[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [caption, setCaption] = useState('');
  const [isPrimary, setIsPrimary] = useState(false);
  const [replacePhotoId, setReplacePhotoId] = useState('');
  const [destinationId, setDestinationId] = useState('');
  const [fileInputKey, setFileInputKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const permissions = animal.permissions;
  const activePhotos = photos.filter((photo) => photo.status === 'ACTIVE');
  const currentSheepfold = sheepfolds.find(
    (sheepfold) => sheepfold.id === animal.sheepfoldId,
  );
  const destinations = sheepfolds.filter(
    (sheepfold) =>
      sheepfold.status === 'APPROVED' && sheepfold.id !== animal.sheepfoldId,
  );

  async function loadPhotos() {
    setPhotos(
      await apiRequest<AnimalPhotoRecord[]>(`/animals/${animal.id}/photos`),
    );
  }

  async function loadTransfers() {
    setTransfers(
      await apiRequest<AnimalTransferRecord[]>(
        `/animals/${animal.id}/transfers`,
      ),
    );
  }

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    Promise.all([
      apiRequest<AnimalPhotoRecord[]>(`/animals/${animal.id}/photos`),
      apiRequest<AnimalTransferRecord[]>(`/animals/${animal.id}/transfers`),
    ])
      .then(([nextPhotos, nextTransfers]) => {
        if (!active) return;
        setPhotos(nextPhotos);
        setTransfers(nextTransfers);
      })
      .catch((loadError: unknown) => {
        if (active) setError(getErrorMessage(loadError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [animal.id]);

  async function uploadPhoto(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    if (!selectedFile) {
      setError('Sélectionnez un fichier photo.');
      return;
    }
    if (selectedFile.size > MAX_PHOTO_BYTES) {
      setError('La photo ne peut pas dépasser 5 Mo.');
      return;
    }
    if (
      activePhotos.length >= MAX_ACTIVE_PHOTOS &&
      replacePhotoId.length === 0
    ) {
      setError('À 12 photos actives, choisissez une photo à remplacer.');
      return;
    }
    const body = new FormData();
    body.set('file', selectedFile);
    body.set('caption', caption);
    body.set('isPrimary', String(isPrimary));
    if (replacePhotoId) body.set('replacePhotoId', replacePhotoId);

    setSaving(true);
    try {
      await apiRequest<AnimalPhotoRecord>(`/animals/${animal.id}/photos`, {
        method: 'POST',
        body,
      });
      setSelectedFile(null);
      setCaption('');
      setIsPrimary(false);
      setReplacePhotoId('');
      setFileInputKey((key) => key + 1);
      setNotice('Photo enregistrée.');
      await loadPhotos();
    } catch (uploadError) {
      setError(getErrorMessage(uploadError));
    } finally {
      setSaving(false);
    }
  }

  async function updatePhoto(
    photo: AnimalPhotoRecord,
    nextCaption: string,
    makePrimary = photo.isPrimary,
  ) {
    setError(null);
    setNotice(null);
    setSaving(true);
    try {
      await apiRequest<AnimalPhotoRecord>(
        `/animals/${animal.id}/photos/${photo.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            caption: nextCaption,
            isPrimary: makePrimary,
          }),
        },
      );
      setNotice('Métadonnées de la photo mises à jour.');
      await loadPhotos();
    } catch (updateError) {
      setError(getErrorMessage(updateError));
    } finally {
      setSaving(false);
    }
  }

  async function transferAnimal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    if (!destinationId) {
      setError('Sélectionnez une bergerie de destination.');
      return;
    }
    setSaving(true);
    try {
      await apiRequest<AnimalRecord>(`/animals/${animal.id}/transfers`, {
        method: 'POST',
        body: JSON.stringify({ toSheepfoldId: destinationId }),
      });
      setDestinationId('');
      setNotice('Transfert enregistré.');
      await Promise.all([loadTransfers(), onAnimalChanged()]);
    } catch (transferError) {
      setError(getErrorMessage(transferError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section
      aria-label={`Détails J3 de ${animal.earTag}`}
      className="space-y-6 rounded-xl border border-green-100 bg-green-50/40 p-5"
    >
      <h3 className="text-lg font-semibold text-green-950">
        Généalogie, album et transferts — {animal.earTag}
      </h3>
      {error && (
        <p
          className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-red-800"
          role="alert"
        >
          {error}
        </p>
      )}
      {notice && (
        <p
          className="rounded-md border border-green-200 bg-white px-4 py-3 text-green-900"
          role="status"
        >
          {notice}
        </p>
      )}
      {loading ? (
        <p role="status">Chargement des informations J3…</p>
      ) : (
        <>
          <section aria-label="Pedigree">
            <h4 className="font-semibold">Pedigree — 4 générations</h4>
            <ol className="mt-2 space-y-2">
              <li>
                Génération actuelle: {animal.earTag}
                {animal.name ? ` — ${animal.name}` : ''}
              </li>
              {[1, 2, 3].map((generation) => {
                const ancestors = animal.pedigree.filter(
                  (entry) => entry.generation === generation,
                );
                return (
                  <li key={generation}>
                    <h5 className="font-medium">Génération {generation + 1}</h5>
                    {ancestors.length === 0 ? (
                      <p className="text-sm text-slate-600">
                        Aucun ancêtre renseigné.
                      </p>
                    ) : (
                      <ul className="ml-5 list-disc">
                        {ancestors.map((ancestor) => (
                          <li
                            key={`${ancestor.childId}-${ancestor.relationship}-${ancestor.id}`}
                          >
                            {ancestor.relationship === 'FATHER'
                              ? 'Père'
                              : 'Mère'}
                            : {ancestor.earTag}
                            {ancestor.name ? ` — ${ancestor.name}` : ''}
                            {ancestor.birthDate
                              ? ` (${ancestor.birthDate})`
                              : ''}
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>

          <section aria-label="Album photo" className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h4 className="font-semibold">Album photo</h4>
              <p aria-live="polite">
                {activePhotos.length}/{MAX_ACTIVE_PHOTOS} photos actives
              </p>
            </div>
            {permissions?.canEdit ? (
              <form
                className="grid gap-3 rounded-lg bg-white p-4"
                onSubmit={uploadPhoto}
              >
                <label className="grid gap-1 text-sm font-medium">
                  Ajouter ou remplacer une photo
                  <input
                    key={fileInputKey}
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(event) =>
                      setSelectedFile(event.target.files?.[0] ?? null)
                    }
                    required
                    type="file"
                  />
                </label>
                <label className="grid gap-1 text-sm font-medium">
                  Légende
                  <input
                    maxLength={500}
                    onChange={(event) => setCaption(event.target.value)}
                    value={caption}
                  />
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    checked={isPrimary}
                    onChange={(event) => setIsPrimary(event.target.checked)}
                    type="checkbox"
                  />
                  Photo principale
                </label>
                {activePhotos.length >= MAX_ACTIVE_PHOTOS && (
                  <label className="grid gap-1 text-sm font-medium">
                    Photo à remplacer *
                    <select
                      onChange={(event) =>
                        setReplacePhotoId(event.target.value)
                      }
                      required
                      value={replacePhotoId}
                    >
                      <option value="">Choisir une photo active</option>
                      {activePhotos.map((photo) => (
                        <option key={photo.id} value={photo.id}>
                          {photo.caption || photo.id}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <button
                  className="w-fit rounded-md bg-green-800 px-4 py-2 font-semibold text-white disabled:opacity-50"
                  disabled={saving}
                  type="submit"
                >
                  {saving ? 'Enregistrement…' : 'Enregistrer la photo'}
                </button>
              </form>
            ) : (
              <p className="text-sm text-slate-600">
                Accès en lecture seule à l’album.
              </p>
            )}
            {photos.length === 0 ? (
              <p>Aucune photo disponible.</p>
            ) : (
              <ul className="grid gap-4 sm:grid-cols-2">
                {photos.map((photo) => (
                  <li
                    className="space-y-2 rounded-lg bg-white p-4"
                    key={photo.id}
                  >
                    <a
                      href={`${API_ORIGIN}${photo.url}`}
                      rel="noreferrer"
                      target="_blank"
                    >
                      <Image
                        alt={photo.caption || `Photo de ${animal.earTag}`}
                        className="max-h-56 w-full rounded-md object-contain"
                        crossOrigin="use-credentials"
                        height={480}
                        unoptimized
                        src={`${API_ORIGIN}${photo.url}`}
                        width={720}
                      />
                    </a>
                    <p className="text-sm">
                      {photo.status === 'REPLACED'
                        ? 'Version remplacée (archive)'
                        : photo.isPrimary
                          ? 'Photo principale'
                          : 'Photo active'}
                    </p>
                    <p className="text-xs text-slate-600">
                      Importée le {new Date(photo.createdAt).toLocaleString()}
                    </p>
                    <p className="text-xs text-slate-600">
                      Importée par le compte {photo.importerAccountId}
                    </p>
                    {permissions?.canEdit && photo.status === 'ACTIVE' ? (
                      <label className="grid gap-1 text-sm">
                        Légende
                        <input
                          defaultValue={photo.caption ?? ''}
                          maxLength={500}
                          onBlur={(event) => {
                            if (
                              event.currentTarget.value !==
                              (photo.caption ?? '')
                            ) {
                              void updatePhoto(
                                photo,
                                event.currentTarget.value,
                              );
                            }
                          }}
                        />
                      </label>
                    ) : (
                      photo.caption && <p>{photo.caption}</p>
                    )}
                    {permissions?.canEdit &&
                      photo.status === 'ACTIVE' &&
                      !photo.isPrimary && (
                        <button
                          className="font-medium text-green-800 underline"
                          disabled={saving}
                          onClick={() =>
                            void updatePhoto(photo, photo.caption ?? '', true)
                          }
                          type="button"
                        >
                          Définir comme principale
                        </button>
                      )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-label="Transferts" className="space-y-3">
            <h4 className="font-semibold">Historique des transferts</h4>
            <p>
              Bergerie actuelle:{' '}
              {currentSheepfold?.name ?? 'Aucune bergerie connue'}
            </p>
            {permissions?.canTransfer && (
              <form
                className="flex flex-wrap items-end gap-3"
                onSubmit={transferAnimal}
              >
                <label className="grid gap-1 text-sm font-medium">
                  Transférer vers une bergerie approuvée
                  <select
                    onChange={(event) => setDestinationId(event.target.value)}
                    required
                    value={destinationId}
                  >
                    <option value="">Choisir une destination</option>
                    {destinations.map((destination) => (
                      <option key={destination.id} value={destination.id}>
                        {destination.name}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  className="rounded-md bg-green-800 px-4 py-2 font-semibold text-white disabled:opacity-50"
                  disabled={saving || destinations.length === 0}
                  type="submit"
                >
                  Enregistrer le transfert
                </button>
              </form>
            )}
            {transfers.length === 0 ? (
              <p>Aucun transfert enregistré.</p>
            ) : (
              <ol className="space-y-2">
                {transfers.map((transfer) => (
                  <li className="rounded-md bg-white p-3" key={transfer.id}>
                    {transfer.fromSheepfoldName ?? 'Origine inconnue'} →{' '}
                    {transfer.toSheepfoldName} —{' '}
                    {new Date(transfer.createdAt).toLocaleString()} — compte{' '}
                    {transfer.performedByAccountId}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </>
      )}
    </section>
  );
}

export { AnimalWorkflows };
