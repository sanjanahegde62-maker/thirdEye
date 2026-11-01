package com.thirdeye.backend.migration;

import java.sql.*;
import java.util.*;

/**
 * Explicit, repeatable importer for a verified H2 file into PostgreSQL.
 * Defaults to dry-run. Source is opened read-only. Never launched by the app.
 * Required environment: THIRDEYE_IMPORT_H2_PATH (H2 base path, no .mv.db),
 * THIRDEYE_PROJECT_OWNER_EMAIL, SPRING_DATASOURCE_URL/USERNAME/PASSWORD.
 * Set THIRDEYE_IMPORT_APPLY=RESTORE_H2_TO_POSTGRES and THIRDEYE_TARGET_BACKUP_VERIFIED=true only after reviewing the dry-run and backing up target.
 */
public final class H2ToPostgresImport {
    private static final List<String> TABLES = List.of(
            "app_users", "projects", "reviews", "findings", "generated_tests",
            "user_profile", "notifications", "notification_preferences");
    private H2ToPostgresImport() {}

    public static void main(String[] args) throws Exception {
        String sourceBase = required("THIRDEYE_IMPORT_H2_PATH");
        String ownerEmail = required("THIRDEYE_PROJECT_OWNER_EMAIL").trim().toLowerCase(Locale.ROOT);
        String targetUrl = required("SPRING_DATASOURCE_URL");
        String targetUser = required("SPRING_DATASOURCE_USERNAME");
        String targetPassword = env("SPRING_DATASOURCE_PASSWORD", "");
        if (!targetUrl.startsWith("jdbc:postgresql:")) throw new IllegalArgumentException("Target URL must use PostgreSQL JDBC.");
        boolean apply = "RESTORE_H2_TO_POSTGRES".equals(env("THIRDEYE_IMPORT_APPLY", ""));
        if (apply && !"true".equalsIgnoreCase(env("THIRDEYE_TARGET_BACKUP_VERIFIED", "false")))
            throw new IllegalStateException("Apply is blocked until THIRDEYE_TARGET_BACKUP_VERIFIED=true after a verified target backup.");
        String sourceUrl = "jdbc:h2:file:" + sourceBase + ";IFEXISTS=TRUE;ACCESS_MODE_DATA=r";

        try (Connection source = DriverManager.getConnection(sourceUrl, "sa", "");
             Connection target = DriverManager.getConnection(targetUrl, targetUser, targetPassword)) {
            if (!target.getMetaData().getDatabaseProductName().toLowerCase(Locale.ROOT).contains("postgresql"))
                throw new IllegalStateException("Refusing import: target is not PostgreSQL.");
            requireTables(source, TABLES);
            requireTables(target, TABLES);
            if (!hasColumn(target, "projects", "owner_user_id"))
                throw new IllegalStateException("Target schema is not ready: projects.owner_user_id is missing. Start the updated app against this target first, then stop it.");
            long sourceProjects = count(source, "projects");
            long sourceReviews = count(source, "reviews");
            long sourceUsers = count(source, "app_users");
            if (sourceUsers == 0) throw new IllegalStateException("Source has no accounts; refusing to guess a project owner.");
            if (findUserId(source, ownerEmail) < 0 && findUserId(target, ownerEmail) < 0)
                throw new IllegalStateException("Configured owner account is not present in source or target; refusing to guess.");
            System.out.printf("Source rows: users=%d, projects=%d, reviews=%d, findings=%d, generated_tests=%d%n",
                    sourceUsers, sourceProjects, sourceReviews, count(source,"findings"), count(source,"generated_tests"));
            System.out.printf("Target rows before import: users=%d, projects=%d, reviews=%d, findings=%d, generated_tests=%d%n",
                    count(target,"app_users"), count(target,"projects"), count(target,"reviews"), count(target,"findings"), count(target,"generated_tests"));
            System.out.println("Project ownership will be assigned only to the explicitly configured target account.");
            System.out.println("Mode: " + (apply ? "APPLY" : "DRY RUN (no target writes)"));
            if (!apply) return;

            target.setAutoCommit(false);
            try {
                Map<Long,Long> userIds = importUsers(source, target);
                long ownerId = findUserId(target, ownerEmail);
                if (ownerId < 0) throw new IllegalStateException("Configured project owner account is not present in PostgreSQL or imported users.");
                for (String table : TABLES) {
                    if (table.equals("app_users")) continue;
                    importTable(source, target, table, userIds, ownerId);
                }
                resetSequences(target);
                target.commit();
                System.out.println("Import committed. Source database remained read-only.");
            } catch (Exception e) {
                target.rollback();
                throw e;
            }
        }
    }

    private static Map<Long,Long> importUsers(Connection source, Connection target) throws SQLException {
        Map<Long,Long> mapping = new HashMap<>();
        String sql = "SELECT id, full_name, email, password_hash, created_at FROM app_users ORDER BY id";
        try (Statement st=source.createStatement(); ResultSet rs=st.executeQuery(sql)) {
            while (rs.next()) {
                long oldId=rs.getLong("id"); String email=rs.getString("email");
                long targetId=findUserId(target,email);
                if (targetId < 0) {
                    if (idExists(target,"app_users",oldId)) throw new SQLException("Conflicting app_users primary key; import rolled back.");
                    try (PreparedStatement insert=target.prepareStatement("INSERT INTO app_users (id,full_name,email,password_hash,created_at) VALUES (?,?,?,?,?)")) {
                        insert.setLong(1,oldId); insert.setString(2,rs.getString("full_name")); insert.setString(3,email);
                        insert.setString(4,rs.getString("password_hash")); insert.setObject(5,rs.getObject("created_at")); insert.executeUpdate();
                    }
                    targetId=oldId;
                }
                mapping.put(oldId,targetId);
            }
        }
        return mapping;
    }

    private static void importTable(Connection source, Connection target, String table,
                                    Map<Long,Long> userIds, long ownerId) throws SQLException {
        List<String> sourceColumns=columns(source,table), targetColumns=columns(target,table);
        List<String> columns=new ArrayList<>();
        for(String col:sourceColumns) if(targetColumns.contains(col) && !col.equals("owner_user_id")) columns.add(col);
        if(!columns.contains("id")) throw new SQLException("No id column for " + table);
        if(table.equals("projects")) columns.add("owner_user_id");
        String select="SELECT "+String.join(",",columns.stream().filter(c -> !c.equals("owner_user_id")).toList())+" FROM "+table+" ORDER BY id";
        String placeholders=String.join(",",Collections.nCopies(columns.size(),"?"));
        String insertSql="INSERT INTO "+table+" ("+String.join(",",columns)+") VALUES ("+placeholders+") ON CONFLICT (id) DO NOTHING";
        try(Statement read=source.createStatement(); ResultSet rows=read.executeQuery(select);
            PreparedStatement insert=target.prepareStatement(insertSql)) {
            while(rows.next()) {
                List<Object> expected=new ArrayList<>();
                for(String col:columns) {
                    Object value;
                    if(col.equals("owner_user_id")) value=ownerId;
                    else {
                        value=convert(rows.getObject(col));
                        if(col.equals("user_id") && value instanceof Number n) value=userIds.getOrDefault(n.longValue(),n.longValue());
                        if(table.equals("notifications") && col.equals("user_id") && value==null) {
                            Object review=convert(rows.getObject("review_id"));
                            if(review instanceof Number) value=ownerId;
                        }
                    }
                    expected.add(value);
                }
                int parameter=1;
                for(Object value:expected) insert.setObject(parameter++,value);
                if(insert.executeUpdate()==0) verifyExisting(target,table,columns,expected);
            }
        }
    }

    private static void verifyExisting(Connection c,String table,List<String> columns,List<Object> expected) throws SQLException {
        String sql="SELECT "+String.join(",",columns)+" FROM "+table+" WHERE id=?";
        try(PreparedStatement ps=c.prepareStatement(sql)) {
            ps.setObject(1,expected.get(columns.indexOf("id")));
            try(ResultSet rs=ps.executeQuery()) {
                if(!rs.next()) throw new SQLException("Conflict could not be verified in "+table+"; rolled back.");
                for(int i=0;i<columns.size();i++) {
                    Object actual=convert(rs.getObject(columns.get(i)));
                    if(!sameValue(expected.get(i),actual)) throw new SQLException("Existing row differs from source in "+table+"; refusing to overwrite or skip it.");
                }
            }
        }
    }
    private static boolean sameValue(Object a,Object b) {
        if(a==null||b==null) return a==b;
        if(a instanceof Number && b instanceof Number) return new java.math.BigDecimal(a.toString()).compareTo(new java.math.BigDecimal(b.toString()))==0;
        if(a instanceof Timestamp x && b instanceof Timestamp y) return x.toLocalDateTime().equals(y.toLocalDateTime());
        return a.toString().equals(b.toString());
    }
    private static Object convert(Object value) throws SQLException {
        if(value instanceof Clob clob) return clob.getSubString(1,(int)clob.length());
        if(value instanceof java.sql.Array array) return array.getArray();
        return value;
    }
    private static long findUserId(Connection c,String email) throws SQLException {
        try(PreparedStatement ps=c.prepareStatement("SELECT id FROM app_users WHERE lower(trim(email))=lower(trim(?))")) {
            ps.setString(1,email); try(ResultSet rs=ps.executeQuery()){ if(rs.next()) return rs.getLong(1); }
        } return -1;
    }
    private static boolean idExists(Connection c,String table,long id) throws SQLException {
        try(PreparedStatement ps=c.prepareStatement("SELECT 1 FROM "+table+" WHERE id=?")){ps.setLong(1,id);try(ResultSet rs=ps.executeQuery()){return rs.next();}}
    }
    private static long count(Connection c,String table) throws SQLException {
        try(Statement st=c.createStatement();ResultSet rs=st.executeQuery("SELECT COUNT(*) FROM "+table)){rs.next();return rs.getLong(1);}
    }
    private static List<String> columns(Connection c,String table) throws SQLException {
        List<String> result=new ArrayList<>();
        try(ResultSet rs=c.getMetaData().getColumns(null,null,table,null)){while(rs.next())result.add(rs.getString("COLUMN_NAME").toLowerCase(Locale.ROOT));}
        if(result.isEmpty()) try(ResultSet rs=c.getMetaData().getColumns(null,null,table.toUpperCase(Locale.ROOT),null)){while(rs.next())result.add(rs.getString("COLUMN_NAME").toLowerCase(Locale.ROOT));}
        return result;
    }
    private static boolean hasColumn(Connection c,String table,String col) throws SQLException { return columns(c,table).contains(col); }
    private static void requireTables(Connection c,List<String> names) throws SQLException {
        for(String name:names) if(columns(c,name).isEmpty()) throw new SQLException("Required table missing: "+name);
    }
    private static void resetSequences(Connection c) throws SQLException {
        for(String table:TABLES) {
            String sql="SELECT setval(pg_get_serial_sequence('"+table+"','id'), COALESCE(MAX(id),1), MAX(id) IS NOT NULL) FROM "+table;
            try(Statement st=c.createStatement()){st.execute(sql);}
        }
    }
    private static String env(String key,String fallback){String v=System.getenv(key);return v==null?fallback:v;}
    private static String required(String key){String v=System.getenv(key);if(v==null||v.isBlank())throw new IllegalArgumentException("Required environment variable is not set: "+key);return v;}
}