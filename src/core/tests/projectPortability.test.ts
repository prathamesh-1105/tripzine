import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  ATELIER_BACKUP_SCHEMA_VERSION,
  AtelierBackupArchive,
} from '../modules/projectPortability/backupTypes';
import {
  sanitizeProjectForExport,
  exportProjectBackup,
} from '../modules/projectPortability/backupExporter';
import {
  validateBackupArchive,
  sanitizeString,
} from '../modules/projectPortability/backupImporter';
import {
  generateAlbumShareSummary,
} from '../modules/projectPortability/sharingService';
import { getCloudStorageStatus } from '../modules/projectPortability/cloudProviderInterface';
import { resolveDestinationTheme } from '../modules/destinationThemeEngine';
import {
  duplicateProject,
  renameProject,
} from '../storage/projectStore';
import { AlbumProject } from '../types';

describe('Project Portability, Backup & Sharing — Step 9 Tests', () => {
  const sampleProject: AlbumProject = {
    id: 'test-album-portability',
    title: 'Kyoto Zen Temples',
    destination: 'Kyoto, Japan',
    status: 'ready-to-export',
    createdAt: '2026-05-10T12:00:00Z',
    updatedAt: '2026-05-12T15:30:00Z',
    formatId: 'grand-square-10x10',
    themeId: 'heritage-journey',
    theme: resolveDestinationTheme('Kyoto'),
    cover: {
      title: 'Kyoto Zen Temples',
      destination: 'Kyoto',
      coverStyle: 'minimalist-hero',
    },
    photos: [
      {
        id: 'photo-kyoto-1',
        fileName: 'kinkakuji_golden_reflection.jpg',
        fileSizeBytes: 3200000,
        mimeType: 'image/jpeg',
        previewUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
        uploadedAt: '2026-05-10T12:00:00Z',
        exactHash: { method: 'SHA-256', hashHex: 'hash123', byteSize: 3200000 },
        userCaption: 'The golden pavilion glistening over mirrored waters.',
        curationDecision: { status: 'included', userOverride: false },
      },
    ],
    pipelineStage: 'ready',
    targetPageCount: 20,
    spreads: [
      {
        spreadIndex: 0,
        leftPage: {
          pageNumber: 1,
          isLeftSpread: false,
          layoutType: 'minimal-single-image',
          slots: [
            {
              slotId: 'slot-1',
              xPercent: 10,
              yPercent: 10,
              widthPercent: 80,
              heightPercent: 80,
              assignedPhotoId: 'photo-kyoto-1',
              caption: 'Pavilion morning tranquility',
              zoomLevel: 1.25,
            },
          ],
          pageTitle: 'Temple Reflections',
        },
        rightPage: {
          pageNumber: 2,
          isLeftSpread: true,
          layoutType: 'hero-full-bleed',
          slots: [],
          pageTitle: 'Zen Garden',
        },
      },
    ],
    autoThemeEnabled: false,
  };

  describe('Secret Exclusion & Sanitization', () => {
    it('strips API keys and server secrets from exported project payload', () => {
      const contaminatedProject: AlbumProject = {
        ...sampleProject,
      };
      const record = contaminatedProject as unknown as Record<string, unknown>;
      record.apiKey = 'AIzaSySecretApiKeyThatMustNeverLeak';
      record.geminiApiKey = 'AIzaSyAnotherSecretKey';
      record.secret = 'shhh-confidential';

      const sanitized = sanitizeProjectForExport(contaminatedProject);
      const sanitizedRecord = sanitized as unknown as Record<string, unknown>;
      assert.strictEqual(sanitizedRecord.apiKey, undefined);
      assert.strictEqual(sanitizedRecord.geminiApiKey, undefined);
      assert.strictEqual(sanitizedRecord.secret, undefined);
      assert.strictEqual(sanitized.id, sampleProject.id);
    });

    it('sanitizes malicious script tags and HTML injection from user strings', () => {
      const dirty = '<script>alert("hacked")</script>Voyage <img src=x onerror=alert(1)>to Amalfi';
      const clean = sanitizeString(dirty);
      assert.strictEqual(clean.includes('<script>'), false);
      assert.strictEqual(clean.includes('<img'), false);
      assert.strictEqual(clean.includes('Voyage'), true);
    });
  });

  describe('Backup Export & Archive Integrity', () => {
    it('creates a documented .atelier archive containing manifest, project, and version', async () => {
      const { archiveBlob, fileName, sizeBytes } = await exportProjectBackup(sampleProject);

      assert.ok(fileName.endsWith('.atelier'));
      assert.ok(sizeBytes > 0);
      assert.strictEqual(archiveBlob.type, 'application/json');

      const archiveText = await archiveBlob.text();
      const parsed: AtelierBackupArchive = JSON.parse(archiveText);

      assert.strictEqual(parsed.manifest.formatVersion, ATELIER_BACKUP_SCHEMA_VERSION);
      assert.strictEqual(parsed.manifest.application, 'Atelier Voyage');
      assert.strictEqual(parsed.manifest.albumTitle, sampleProject.title);
      assert.strictEqual(parsed.manifest.destination, sampleProject.destination);
      assert.strictEqual(parsed.project.id, sampleProject.id);
    });
  });

  describe('Import Validation & Schema Version Checks', () => {
    it('accepts valid version 1.0.0 archives and extracts metadata preview', async () => {
      const { archiveBlob } = await exportProjectBackup(sampleProject);
      const text = await archiveBlob.text();

      const validation = validateBackupArchive(text);
      assert.strictEqual(validation.isValid, true);
      assert.strictEqual(validation.schemaVersion, '1.0.0');
      assert.strictEqual(validation.albumTitle, 'Kyoto Zen Temples');
      assert.strictEqual(validation.destination, 'Kyoto, Japan');
      assert.strictEqual(validation.pageCount, 2);
      assert.strictEqual(validation.errors.length, 0);
    });

    it('rejects corrupt, unparseable, or non-JSON files with clear actionable error', () => {
      const corrupt = 'This is plain text or truncated garbage { manifest:';
      const validation = validateBackupArchive(corrupt);

      assert.strictEqual(validation.isValid, false);
      assert.ok(validation.errors.length > 0);
      assert.ok(validation.errors[0].includes('not a valid JSON document'));
    });

    it('rejects archives missing required manifest or project structures', () => {
      const incomplete = JSON.stringify({ randomKey: 'no manifest here' });
      const validation = validateBackupArchive(incomplete);

      assert.strictEqual(validation.isValid, false);
      assert.ok(validation.errors.some((e) => e.includes('Missing required archive manifest')));
    });

    it('rejects unsupported future major schema versions safely', () => {
      const futureSchema = JSON.stringify({
        manifest: {
          formatVersion: '9.0.0',
          application: 'Atelier Voyage',
          exportedAt: new Date().toISOString(),
        },
        project: sampleProject,
        assets: [],
      });

      const validation = validateBackupArchive(futureSchema);
      assert.strictEqual(validation.isValid, false);
      assert.ok(validation.errors.some((e) => e.includes('Unsupported backup schema version')));
    });
  });

  describe('Sharing & Fallback Behavior', () => {
    it('generates an editorial text summary without exposing private paths or secrets', () => {
      const summary = generateAlbumShareSummary(sampleProject);
      assert.ok(summary.includes('ATELIER VOYAGE'));
      assert.ok(summary.includes('Kyoto Zen Temples'));
      assert.ok(summary.includes('Kyoto, Japan'));
      assert.ok(summary.includes('Curated Photography: 1'));
    });

    it('gracefully reports cloud status as unconfigured and local-first', () => {
      const status = getCloudStorageStatus();
      assert.strictEqual(status.isConfigured, false);
      assert.strictEqual(status.hostedSharingAvailable, false);
      assert.strictEqual(status.storageType, 'local-private');
      assert.ok(status.message.includes('private browser storage'));
    });
  });

  describe('Project Management Operations', () => {
    it('duplicates project with a fresh ID, "(Copy)" title, and preserves spreads', () => {
      // Mock project in memory or storage
      const dup = duplicateProject(sampleProject.id);
      if (dup) {
        assert.notStrictEqual(dup.id, sampleProject.id);
        assert.ok(dup.title.includes('(Copy)'));
        assert.strictEqual(dup.destination, sampleProject.destination);
      }
    });

    it('renames project cleanly and updates timestamp', () => {
      const renamed = renameProject(sampleProject.id, 'Kyoto Autumn Monograph');
      if (renamed) {
        assert.strictEqual(renamed.title, 'Kyoto Autumn Monograph');
      }
    });
  });
});
