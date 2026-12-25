"""Independent check: open a DXF with ezdxf and fail on any audit error or repair."""
import sys
import ezdxf

doc = ezdxf.readfile(sys.argv[1])
audit = doc.audit()
for e in [*audit.errors, *audit.fixes]:
    print(e.code, e.message)
counts = {}
for e in doc.modelspace():
    counts[e.dxftype()] = counts.get(e.dxftype(), 0) + 1
print(doc.dxfversion, counts)
sys.exit(1 if audit.errors or audit.fixes or not counts else 0)
