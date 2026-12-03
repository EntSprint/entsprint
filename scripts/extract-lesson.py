"""Extract existing PPTX/DOCX text for review. Never generate questions."""
import hashlib
import json
import re
import sys
import zipfile
from pathlib import Path
from xml.etree import ElementTree


def extract(source, output):
    root = Path(__file__).resolve().parents[1]
    private = (root / '.private').resolve()
    source, output = Path(source).resolve(strict=True), Path(output).resolve()
    if not (source.is_relative_to(private) or source.is_relative_to((root / 'nct_sources').resolve())):
        raise ValueError('Source must stay private')
    if not output.parent.resolve(strict=True).is_relative_to(private) or output.exists():
        raise ValueError('Use a new output inside .private')
    blocks = []
    if source.stat().st_size > 25 * 1024 * 1024:
        raise ValueError('Lesson archive too large')
    with zipfile.ZipFile(source) as archive:
        if source.suffix.lower() == '.pptx':
            members = sorted((name for name in archive.namelist() if re.fullmatch(r'ppt/slides/slide\d+\.xml', name)),
                             key=lambda name: int(re.search(r'slide(\d+)', name).group(1)))
        elif source.suffix.lower() == '.docx':
            members = ['word/document.xml']
        else:
            raise ValueError('Supported: PPTX and DOCX')
        if len(members) > 2000:
            raise ValueError('Lesson too large')
        if sum(archive.getinfo(name).file_size for name in members) > 20 * 1024 * 1024:
            raise ValueError('Extracted lesson too large')
        for page, name in enumerate(members, 1):
            if archive.getinfo(name).file_size > 10 * 1024 * 1024:
                raise ValueError('Lesson XML too large')
            tree = ElementTree.fromstring(archive.read(name))
            text = '\n'.join(element.text for element in tree.iter() if element.tag.endswith('}t') and element.text)
            blocks.append({'page': page, 'text': text})
    result = {'source': str(source.relative_to(root)), 'sha256': hashlib.sha256(source.read_bytes()).hexdigest(),
              'pagination': 'slides' if source.suffix.lower() == '.pptx' else 'document-text; verify actual page manually', 'blocks': blocks}
    with output.open('x', encoding='utf-8') as handle:
        json.dump(result, handle, ensure_ascii=False, indent=2)
    print(json.dumps({'extractedBlocks': len(blocks), 'questionsGenerated': 0}))


if __name__ == '__main__':
    try:
        extract(*sys.argv[1:])
    except Exception:
        print('Extraction stopped. Check private paths, file type and unused output.', file=sys.stderr)
        sys.exit(1)
