import importlib.util
import io
import json
import os
from pathlib import Path
import tarfile
import tempfile
import unittest

spec = importlib.util.spec_from_file_location('receiver', Path(__file__).with_name('receive-frontend.py'))
receiver = importlib.util.module_from_spec(spec)
spec.loader.exec_module(receiver)
SHA = 'a' * 40


class DeploymentTests(unittest.TestCase):
    def archive(self, extra=None, sha=SHA):
        output = io.BytesIO()
        with tarfile.open(fileobj=output, mode='w:gz') as archive:
            for name, value in {'index.html': '<pf-root></pf-root>', 'config.json': '{}',
                                'release.json': json.dumps({'sha': sha})}.items():
                content = value.encode()
                member = tarfile.TarInfo(name)
                member.size = len(content)
                archive.addfile(member, io.BytesIO(content))
            if extra is not None:
                archive.addfile(extra)
        output.seek(0)
        return output

    def test_publishes_and_records_previous_release(self):
        with tempfile.TemporaryDirectory() as folder:
            base = Path(folder)
            (base / 'old').mkdir()
            (base / 'current').symlink_to('old')
            def check(sha):
                self.assertEqual(SHA, sha)
                self.assertFalse(Path(os.readlink(base / 'current')).is_absolute())
                self.assertTrue((base / 'current/index.html').is_file())
                self.assertEqual(0o755, (base / 'current').stat().st_mode & 0o777)
            receiver.publish(self.archive(), SHA, base, check)
            self.assertEqual('old', (base / 'previous-release').read_text().strip())

    def test_failed_public_check_restores_previous_release(self):
        with tempfile.TemporaryDirectory() as folder:
            base = Path(folder)
            (base / 'old').mkdir()
            (base / 'current').symlink_to('old')
            def fail(sha):
                raise ValueError('Проверка сайта завершилась ошибкой')
            with self.assertRaises(ValueError):
                receiver.publish(self.archive(), SHA, base, fail)
            self.assertEqual((base / 'old').resolve(), (base / 'current').resolve())
            self.assertEqual([], list((base / 'releases').iterdir()))

    def test_rejects_wrong_revision_without_switching(self):
        with tempfile.TemporaryDirectory() as folder:
            base = Path(folder)
            with self.assertRaises(ValueError):
                receiver.publish(self.archive(sha='b' * 40), SHA, base, lambda sha: None)
            self.assertFalse((base / 'current').exists())

    def test_rejects_traversal_links_and_hidden_files(self):
        for name, kind in [('../escape', tarfile.REGTYPE), ('/escape', tarfile.REGTYPE),
                           ('link', tarfile.SYMTYPE), ('hardlink', tarfile.LNKTYPE),
                           ('.env', tarfile.REGTYPE), ('pipe', tarfile.FIFOTYPE)]:
            with self.subTest(name=name), tempfile.TemporaryDirectory() as folder:
                member = tarfile.TarInfo(name)
                member.type = kind
                member.linkname = '/etc/passwd'
                with self.assertRaises(ValueError):
                    receiver.extract(self.archive(member), Path(folder), SHA)

    def test_rejects_oversized_extracted_archive(self):
        with tempfile.TemporaryDirectory() as folder:
            previous = receiver.MAX_UNPACKED
            try:
                receiver.MAX_UNPACKED = 1
                with self.assertRaises(ValueError):
                    receiver.extract(self.archive(), Path(folder), SHA)
            finally:
                receiver.MAX_UNPACKED = previous
