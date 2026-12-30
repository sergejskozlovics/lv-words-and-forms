DROP TABLE IF EXISTS MentionFullSearch;

CREATE VIRTUAL TABLE MentionFullSearch USING fts5(
  search_text, tags, mention_id UNINDEXED, prefix='1 2 3', tokenize='unicode61 remove_diacritics 0');

INSERT INTO MentionFullSearch (search_text, tags, mention_id)
  SELECT search_text, 'l' || language || ' k' || kind || ' v' || is_vulgar, id FROM Mention WHERE kind <> 'form' ORDER BY id;

DROP TRIGGER IF EXISTS mention_search_insert;
CREATE TRIGGER mention_search_insert AFTER INSERT ON Mention WHEN new.kind <> 'form' BEGIN
  INSERT INTO MentionFullSearch (search_text, tags, mention_id) VALUES (new.search_text, 'l' || new.language || ' k' || new.kind || ' v' || new.is_vulgar, new.id);
END;

DROP TRIGGER IF EXISTS mention_search_delete;
CREATE TRIGGER mention_search_delete AFTER DELETE ON Mention WHEN old.kind <> 'form' BEGIN
  DELETE FROM MentionFullSearch WHERE mention_id = old.id;
END;

DROP TRIGGER IF EXISTS mention_search_update;
CREATE TRIGGER mention_search_update AFTER UPDATE OF search_text, language, kind, is_vulgar ON Mention BEGIN
  DELETE FROM MentionFullSearch WHERE mention_id = old.id;
  INSERT INTO MentionFullSearch (search_text, tags, mention_id)
    SELECT new.search_text, 'l' || new.language || ' k' || new.kind || ' v' || new.is_vulgar, new.id WHERE new.kind <> 'form';
END;
