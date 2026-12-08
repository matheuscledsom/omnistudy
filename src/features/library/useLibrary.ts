import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { LibraryFileInput } from '../../domain/validation';
import { useAuth } from '../auth/AuthProvider';
import {
  deleteLibraryPdf,
  fetchLibraryFiles,
  uploadLibraryPdf,
  type LibraryFileRecord,
} from './api';

export const LIBRARY_FILES_QUERY_KEY = ['library_files'] as const;

export function useLibraryFiles() {
  const { user } = useAuth();

  return useQuery<LibraryFileRecord[], Error>({
    queryKey: LIBRARY_FILES_QUERY_KEY,
    queryFn: fetchLibraryFiles,
    enabled: Boolean(user),
  });
}

export function useUploadLibraryPdf() {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  return useMutation<
    LibraryFileRecord,
    Error,
    { file: File; metadata: LibraryFileInput }
  >({
    mutationFn: ({ file, metadata }) => {
      if (!user) {
        throw new Error('Entre na sua conta para enviar um PDF.');
      }
      return uploadLibraryPdf({
        userId: user.id,
        file,
        metadata,
      });
    },
    onSuccess: (created) => {
      queryClient.setQueryData<LibraryFileRecord[]>(
        LIBRARY_FILES_QUERY_KEY,
        (prev) => (prev ? [created, ...prev] : [created]),
      );
      void queryClient.invalidateQueries({ queryKey: LIBRARY_FILES_QUERY_KEY });
    },
  });
}

export function useDeleteLibraryPdf() {
  const queryClient = useQueryClient();

  return useMutation<
    void,
    Error,
    Pick<LibraryFileRecord, 'id' | 'storage_path'>
  >({
    mutationFn: deleteLibraryPdf,
    onSuccess: (_data, deleted) => {
      queryClient.setQueryData<LibraryFileRecord[]>(
        LIBRARY_FILES_QUERY_KEY,
        (prev) => prev?.filter((item) => item.id !== deleted.id),
      );
      void queryClient.invalidateQueries({ queryKey: LIBRARY_FILES_QUERY_KEY });
    },
  });
}
